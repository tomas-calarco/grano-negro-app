import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth } from '../auth.js'
import { NEGOCIO } from '../config.js'
import { sinCodigo } from '../codigo-entrega.js'
import { avisoLejania, reanudarSimulacion, sugerirRepartidor } from '../seguimiento.js'
import { vencerSiToca } from '../pagos/pagos.js'
import { promedios, SIN_CALIFICAR } from '../calificaciones.js'

// Los pedidos con Mercado Pago le llegan al local recién cuando el pago está aprobado
const pagoListo = { OR: [{ medioPago: 'EFECTIVO' }, { estadoPago: 'APROBADO' }] }

export const localRouter = Router()

// Todo lo de esta ruta es solo para la cuenta del local
localRouter.use(requerirAuth('LOCAL'))

const ACTIVOS = ['RECIBIDO', 'EN_PREPARACION', 'LISTO', 'EN_CAMINO']

const incluirPedido = {
  cliente: { select: { id: true, nombre: true, telefono: true } },
  repartidor: { select: { id: true, nombre: true } },
  items: { include: { producto: { select: { nombre: true } } } },
}

// Qué cambios de estado puede hacer el local. "En camino" lo marca el repartidor.
function cambiosPermitidos(pedido) {
  switch (pedido.estado) {
    case 'RECIBIDO':
      return ['EN_PREPARACION', 'CANCELADO']
    case 'EN_PREPARACION':
      return ['LISTO', 'CANCELADO']
    case 'LISTO':
      return pedido.tipoEntrega === 'RETIRO' ? ['ENTREGADO', 'CANCELADO'] : ['CANCELADO']
    // Solo si el cliente no atiende o no tiene el código: queda anotado como "sin código"
    case 'EN_CAMINO':
      return ['ENTREGADO']
    default:
      return []
  }
}

function leerId(valor) {
  const id = Number(valor)
  return Number.isInteger(id) && id > 0 ? id : null
}

// ---- Pedidos ----

// Pedidos activos + los terminados de hoy (para el resumen)
localRouter.get('/pedidos', async (req, res) => {
  await vencerSiToca()
  // La medianoche de Argentina (UTC-3, sin horario de verano): el servidor de Vercel está en otra zona horaria
  const TRES_HORAS = 3 * 60 * 60 * 1000
  const inicioDelDia = new Date(Date.now() - TRES_HORAS)
  inicioDelDia.setUTCHours(3, 0, 0, 0)
  const [activos, terminadosHoy] = await Promise.all([
    prisma.pedido.findMany({ where: { estado: { in: ACTIVOS }, ...pagoListo }, orderBy: { creadoEn: 'asc' }, include: incluirPedido, omit: sinCodigo }),
    prisma.pedido.findMany({
      where: { estado: { in: ['ENTREGADO', 'CANCELADO'] }, actualizadoEn: { gte: inicioDelDia }, ...pagoListo },
      orderBy: { actualizadoEn: 'desc' },
      take: 30,
      include: incluirPedido,
      omit: sinCodigo,
    }),
  ])
  // Sugerencia de repartidor para los envíos sin asignar: el del local no tiene que mirar direcciones
  const repartidores = await prisma.usuario.findMany({ where: { rol: 'REPARTIDOR' }, select: { id: true, nombre: true } })
  const pendientes = activos.filter((p) => p.repartidorId && ['EN_PREPARACION', 'LISTO'].includes(p.estado))
  const enCamino = activos.filter((p) => p.estado === 'EN_CAMINO')
  res.json({
    pedidos: activos.map((p) => ({
      ...p,
      cambiosPermitidos: cambiosPermitidos(p),
      sugerencia: ['RECIBIDO', 'EN_PREPARACION', 'LISTO'].includes(p.estado) ? sugerirRepartidor(p, repartidores, pendientes, enCamino) : null,
    })),
    terminadosHoy,
  })
})

localRouter.patch('/pedidos/:id/estado', async (req, res) => {
  const id = leerId(req.params.id)
  const pedido = id && (await prisma.pedido.findFirst({ where: { id, ...pagoListo } }))
  if (!pedido) return res.status(404).json({ error: 'No encontramos ese pedido.' })

  const nuevo = req.body?.estado
  if (!cambiosPermitidos(pedido).includes(nuevo)) {
    return res.status(409).json({ error: 'Ese cambio de estado no se puede hacer ahora. Actualizá la lista.' })
  }
  if (nuevo === 'LISTO' && pedido.tipoEntrega === 'ENVIO' && !pedido.repartidorId) {
    return res.status(400).json({ error: 'Asigná un repartidor antes de marcarlo como listo.' })
  }

  // Cerrar un envío desde el panel: si la moto estaba esperando en esa casa, sigue el viaje
  const sinElCodigo = pedido.estado === 'EN_CAMINO'
  const viaje = sinElCodigo && pedido.viajeId
    ? await prisma.viaje.findUnique({ where: { id: pedido.viajeId }, include: { pedidos: { select: { id: true, estado: true } } } })
    : null
  const nuevoInicio = viaje && reanudarSimulacion(viaje, id)

  // Solo se actualiza si el estado no cambió mientras tanto (dos pestañas abiertas, por ejemplo)
  const { count } = await prisma.pedido.updateMany({ where: { id, estado: pedido.estado }, data: { estado: nuevo, ...(sinElCodigo && { entregadoSinCodigo: true }) } })
  if (count === 0) return res.status(409).json({ error: 'El pedido cambió mientras tanto. Actualizá la lista.' })
  if (nuevoInicio) await prisma.viaje.update({ where: { id: viaje.id }, data: { simInicio: nuevoInicio } })

  const actualizado = await prisma.pedido.findUnique({ where: { id }, include: incluirPedido, omit: sinCodigo })
  res.json({ pedido: { ...actualizado, cambiosPermitidos: cambiosPermitidos(actualizado) } })
})

localRouter.patch('/pedidos/:id/repartidor', async (req, res) => {
  const id = leerId(req.params.id)
  const pedido = id && (await prisma.pedido.findFirst({ where: { id, ...pagoListo } }))
  if (!pedido) return res.status(404).json({ error: 'No encontramos ese pedido.' })
  if (pedido.tipoEntrega !== 'ENVIO') return res.status(400).json({ error: 'Este pedido es para retirar.' })
  if (!['RECIBIDO', 'EN_PREPARACION', 'LISTO'].includes(pedido.estado)) {
    return res.status(409).json({ error: 'Ya no se puede cambiar el repartidor de este pedido.' })
  }

  let repartidorId = null
  if (req.body?.repartidorId != null) {
    repartidorId = leerId(req.body.repartidorId)
    const repartidor = repartidorId && (await prisma.usuario.findFirst({ where: { id: repartidorId, rol: 'REPARTIDOR' } }))
    if (!repartidor) return res.status(400).json({ error: 'Ese repartidor no existe.' })
    // Cada salida lleva como máximo NEGOCIO.maxPedidosPorViaje pedidos
    const pendientes = await prisma.pedido.count({
      where: { repartidorId, id: { not: id }, tipoEntrega: 'ENVIO', estado: { in: ['RECIBIDO', 'EN_PREPARACION', 'LISTO'] } },
    })
    if (pendientes >= NEGOCIO.maxPedidosPorViaje) {
      return res.status(409).json({ error: `${repartidor.nombre} ya tiene ${pendientes} pedidos para su próxima salida. Elegí otro repartidor.` })
    }
  }
  if (repartidorId === null && pedido.estado === 'LISTO') {
    return res.status(400).json({ error: 'Un envío listo tiene que tener repartidor.' })
  }

  const actualizado = await prisma.pedido.update({ where: { id }, data: { repartidorId }, include: incluirPedido, omit: sinCodigo })
  res.json({ pedido: { ...actualizado, cambiosPermitidos: cambiosPermitidos(actualizado) } })
})

// Antes de asignar: ¿el pedido queda lejos de los otros del repartidor? (solo avisa, no bloquea)
localRouter.get('/pedidos/:id/aviso-asignacion', async (req, res) => {
  const id = leerId(req.params.id)
  const repartidorId = leerId(req.query.repartidorId)
  const [pedido, repartidor] = await Promise.all([
    id && prisma.pedido.findUnique({ where: { id } }),
    repartidorId && prisma.usuario.findFirst({ where: { id: repartidorId, rol: 'REPARTIDOR' }, select: { nombre: true } }),
  ])
  if (!pedido || !repartidor) return res.status(404).json({ error: 'No encontramos ese pedido o repartidor.' })
  const suyos = await prisma.pedido.findMany({
    where: { repartidorId, id: { not: id }, tipoEntrega: 'ENVIO', estado: { in: ['EN_PREPARACION', 'LISTO'] } },
    select: { lat: true, lng: true },
  })
  res.json({ aviso: pedido.tipoEntrega === 'ENVIO' ? avisoLejania(pedido, repartidor.nombre.split(' ')[0], suyos) : null })
})

localRouter.get('/repartidores', async (req, res) => {
  const repartidores = await prisma.usuario.findMany({
    where: { rol: 'REPARTIDOR' },
    select: { id: true, nombre: true },
    orderBy: { nombre: 'asc' },
  })
  const [notas, ultimas] = await Promise.all([
    promedios(repartidores.map((r) => r.id)),
    prisma.calificacion.findMany({
      where: { comentario: { not: null } },
      orderBy: { creadoEn: 'desc' },
      take: 10,
      select: { id: true, estrellas: true, comentario: true, pedidoId: true, repartidor: { select: { nombre: true } } },
    }),
  ])
  res.json({ repartidores: repartidores.map((r) => ({ ...r, ...(notas.get(r.id) ?? SIN_CALIFICAR) })), ultimas })
})

// ---- Carta ----

// La carta completa, también los productos agotados
localRouter.get('/carta', async (req, res) => {
  const [categorias, grupos] = await Promise.all([
    prisma.categoria.findMany({
      orderBy: { orden: 'asc' },
      include: {
        productos: { orderBy: { orden: 'asc' }, include: { grupos: { select: { id: true, nombre: true } } } },
      },
    }),
    prisma.grupoOpciones.findMany({ orderBy: { orden: 'asc' }, select: { id: true, nombre: true } }),
  ])
  res.json({ categorias, grupos })
})

// Valida los datos de un producto. "parcial" permite mandar solo algunos campos (para editar).
async function validarProducto(body, parcial) {
  const datos = {}
  const errores = []

  if (!parcial || body.nombre !== undefined) {
    const nombre = String(body.nombre ?? '').trim()
    if (nombre.length < 2 || nombre.length > 60) errores.push('El nombre tiene que tener entre 2 y 60 letras.')
    else datos.nombre = nombre
  }
  if (!parcial || body.descripcion !== undefined) {
    const descripcion = String(body.descripcion ?? '').trim()
    if (descripcion.length > 160) errores.push('La descripción puede tener hasta 160 letras.')
    else datos.descripcion = descripcion
  }
  if (!parcial || body.precio !== undefined) {
    const precio = Number(body.precio)
    if (!Number.isInteger(precio) || precio < 1 || precio > 1_000_000) errores.push('El precio tiene que ser un número entero, sin centavos.')
    else datos.precio = precio
  }
  if (body.disponible !== undefined) {
    if (typeof body.disponible !== 'boolean') errores.push('"Disponible" tiene que ser sí o no.')
    else datos.disponible = body.disponible
  }
  if (!parcial || body.categoriaId !== undefined) {
    const categoriaId = leerId(body.categoriaId)
    const existe = categoriaId && (await prisma.categoria.findUnique({ where: { id: categoriaId } }))
    if (!existe) errores.push('Elegí una categoría.')
    else datos.categoriaId = categoriaId
  }
  if (body.grupos !== undefined) {
    const ids = Array.isArray(body.grupos) ? body.grupos.map(leerId) : [null]
    const encontrados = ids.includes(null) ? [] : await prisma.grupoOpciones.findMany({ where: { id: { in: ids } } })
    if (encontrados.length !== ids.length) errores.push('Alguna de las opciones no existe.')
    else datos.grupos = ids
  }
  return { datos, errores }
}

localRouter.post('/productos', async (req, res) => {
  const { datos, errores } = await validarProducto(req.body ?? {}, false)
  if (errores.length) return res.status(400).json({ error: errores.join(' ') })
  const { grupos = [], ...resto } = datos
  const ultimo = await prisma.producto.findFirst({ where: { categoriaId: resto.categoriaId }, orderBy: { orden: 'desc' } })
  const producto = await prisma.producto.create({
    data: { ...resto, orden: (ultimo?.orden ?? -1) + 1, grupos: { connect: grupos.map((id) => ({ id })) } },
    include: { grupos: { select: { id: true, nombre: true } } },
  })
  res.status(201).json({ producto })
})

localRouter.patch('/productos/:id', async (req, res) => {
  const id = leerId(req.params.id)
  const existe = id && (await prisma.producto.findUnique({ where: { id } }))
  if (!existe) return res.status(404).json({ error: 'No encontramos ese producto.' })

  const { datos, errores } = await validarProducto(req.body ?? {}, true)
  if (errores.length) return res.status(400).json({ error: errores.join(' ') })
  const { grupos, ...resto } = datos
  const producto = await prisma.producto.update({
    where: { id },
    data: { ...resto, ...(grupos ? { grupos: { set: grupos.map((g) => ({ id: g })) } } : {}) },
    include: { grupos: { select: { id: true, nombre: true } } },
  })
  res.json({ producto })
})
