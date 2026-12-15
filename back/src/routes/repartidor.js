import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth } from '../auth.js'
import { NEGOCIO } from '../config.js'
import { comprobarCodigo, sinCodigo } from '../codigo-entrega.js'
import { avisarSalida } from '../avisos.js'
import { promedios, SIN_CALIFICAR } from '../calificaciones.js'
import { calcularRecorrido, destinoDe, llegoA, ordenarParadas, reanudarSimulacion, seguimientoRepartidor } from '../seguimiento.js'

export const repartidorRouter = Router()

// Todo lo de esta ruta es del repartidor logueado, y solo sobre sus pedidos asignados
repartidorRouter.use(requerirAuth('REPARTIDOR'))

const incluir = {
  cliente: { select: { nombre: true, telefono: true } },
  items: { include: { producto: { select: { nombre: true } } } },
}

// Mi viaje en curso (si tengo pedidos en camino) con todos sus pedidos
async function viajeActivo(repartidorId) {
  const enCamino = await prisma.pedido.findFirst({
    where: { repartidorId, estado: 'EN_CAMINO', viajeId: { not: null } },
    select: { viajeId: true },
  })
  if (!enCamino) return null
  return prisma.viaje.findUnique({
    where: { id: enCamino.viajeId },
    include: { pedidos: { include: incluir, omit: sinCodigo, orderBy: { parada: 'asc' } } },
  })
}

repartidorRouter.get('/pedidos', async (req, res) => {
  const [viaje, esperando, notas, comentarios] = await Promise.all([
    viajeActivo(req.usuario.id),
    prisma.pedido.findMany({
      where: { repartidorId: req.usuario.id, estado: { in: ['EN_PREPARACION', 'LISTO'] } },
      orderBy: { creadoEn: 'asc' },
      include: incluir,
      omit: sinCodigo,
    }),
    promedios([req.usuario.id]),
    // Los últimos comentarios, sin decir de quién son
    prisma.calificacion.findMany({
      where: { repartidorId: req.usuario.id, comentario: { not: null } },
      orderBy: { creadoEn: 'desc' },
      take: 5,
      select: { id: true, estrellas: true, comentario: true },
    }),
  ])
  res.json({
    calificacion: { ...(notas.get(req.usuario.id) ?? SIN_CALIFICAR), comentarios },
    viaje: viaje
      ? { ...seguimientoRepartidor(viaje, viaje.pedidos), pedidos: viaje.pedidos }
      : null,
    // Pedidos para la próxima salida
    esperando,
    maxPedidosPorViaje: NEGOCIO.maxPedidosPorViaje,
  })
})

// "Salí con los pedidos": saca juntos los pedidos listos (hasta el máximo) en un solo recorrido
repartidorRouter.post('/salir', async (req, res) => {
  if (await viajeActivo(req.usuario.id)) {
    return res.status(409).json({ error: 'Terminá las entregas de este viaje antes de salir de nuevo.' })
  }
  const listos = await prisma.pedido.findMany({
    where: { repartidorId: req.usuario.id, estado: 'LISTO', tipoEntrega: 'ENVIO' },
    orderBy: { creadoEn: 'asc' },
    take: NEGOCIO.maxPedidosPorViaje,
  })
  if (!listos.length) return res.status(409).json({ error: 'No tenés pedidos listos para salir.' })

  const orden = ordenarParadas(listos)
  const recorrido = await calcularRecorrido(orden.map(destinoDe))
  const paradas = orden.map((p, i) => ({ pedidoId: p.id, ...recorrido.cortes[i] }))

  try {
    await prisma.$transaction(async (tx) => {
      const viaje = await tx.viaje.create({
        data: { repartidorId: req.usuario.id, ruta: recorrido.puntos, paradas, duracionSeg: recorrido.duracionSeg },
      })
      for (const [i, p] of orden.entries()) {
        // Solo si sigue listo y es mío (pudo cambiar mientras se calculaba el recorrido)
        const { count } = await tx.pedido.updateMany({
          where: { id: p.id, estado: 'LISTO', repartidorId: req.usuario.id },
          data: { estado: 'EN_CAMINO', viajeId: viaje.id, parada: i + 1 },
        })
        if (count === 0) throw new Error('cambió')
      }
    })
  } catch {
    return res.status(409).json({ error: 'Algún pedido cambió mientras tanto. Actualizá la lista.' })
  }
  // Se espera el aviso push (como mucho 4 segundos): en Vercel, lo que queda para después de responder se corta
  await avisarSalida(orden)
  res.status(201).json({ ok: true })
})

// "Simular viaje": la moto recorre todo el trayecto sola (para la demo, sin moverse de verdad)
repartidorRouter.post('/viajes/:id/simular', async (req, res) => {
  const viaje = await viajeActivo(req.usuario.id)
  if (!viaje || viaje.id !== Number(req.params.id)) {
    return res.status(404).json({ error: 'No encontramos ese viaje entre los tuyos.' })
  }
  await prisma.viaje.update({ where: { id: viaje.id }, data: { simInicio: new Date() } })
  res.json({ ok: true })
})

// "Entregado": una parada del viaje. Hace falta haber llegado y el código que tiene el cliente.
repartidorRouter.post('/pedidos/:id/entregar', async (req, res) => {
  const id = Number(req.params.id)
  // Si la moto estaba esperando en esta casa, la simulación sigue desde acá
  const viaje = await viajeActivo(req.usuario.id)
  const pedido = viaje?.pedidos.find((p) => p.id === id && p.estado === 'EN_CAMINO')
  if (!pedido) return res.status(409).json({ error: 'Ese pedido no está en camino con vos. Actualizá la lista.' })
  if (!llegoA(viaje, pedido)) return res.status(409).json({ error: 'Todavía no llegaste a la dirección.' })
  const problema = await comprobarCodigo(id, req.body?.codigo)
  if (problema) return res.status(problema.status).json({ error: problema.error })
  const nuevoInicio = reanudarSimulacion(viaje, id)
  const { count } = await prisma.pedido.updateMany({
    where: { id, repartidorId: req.usuario.id, estado: 'EN_CAMINO' },
    data: { estado: 'ENTREGADO' },
  })
  if (count === 0) return res.status(409).json({ error: 'Ese pedido no está en camino con vos. Actualizá la lista.' })
  if (nuevoInicio) await prisma.viaje.update({ where: { id: viaje.id }, data: { simInicio: nuevoInicio } })
  res.json({ ok: true })
})
