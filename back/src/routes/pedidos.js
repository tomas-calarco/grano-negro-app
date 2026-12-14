import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth } from '../auth.js'
import { NEGOCIO } from '../config.js'
import { distanciaKm, seguimientoCliente } from '../seguimiento.js'
import { direccionDe } from '../geo.js'
import { crearOrden, ErrorMercadoPago, mpActivo } from '../pagos/mercadopago.js'
import { vencerSiToca, verificarPago } from '../pagos/pagos.js'

export const pedidosRouter = Router()

// Todo lo de esta ruta es del cliente logueado
pedidosRouter.use(requerirAuth('CLIENTE'))

const incluirDetalle = {
  items: { include: { producto: { select: { nombre: true, imagen: true } } } },
}

class ErrorPedido extends Error {}

// Arma los ítems con los precios de la base. Del navegador solo se usan
// los IDs, las cantidades y las opciones elegidas; nunca los precios.
async function armarItems(itemsPedidos) {
  if (!Array.isArray(itemsPedidos) || itemsPedidos.length === 0) {
    throw new ErrorPedido('El carrito está vacío.')
  }
  if (itemsPedidos.length > NEGOCIO.maxItemsPorPedido) {
    throw new ErrorPedido('El pedido tiene demasiados productos.')
  }

  const ids = [...new Set(itemsPedidos.map((i) => Number(i?.productoId)))]
  const productos = await prisma.producto.findMany({
    where: { id: { in: ids.filter(Number.isInteger) }, disponible: true },
    include: { grupos: { include: { opciones: true } } },
  })
  const porId = new Map(productos.map((p) => [p.id, p]))

  return itemsPedidos.map((item) => {
    const producto = porId.get(Number(item?.productoId))
    if (!producto) throw new ErrorPedido('Uno de los productos ya no está disponible.')

    const cantidad = Number(item.cantidad)
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > NEGOCIO.maxCantidadPorItem) {
      throw new ErrorPedido(`La cantidad de ${producto.nombre} no es válida.`)
    }

    const elegidas = new Set((Array.isArray(item.opciones) ? item.opciones : []).map(Number))
    const nombres = []
    let recargo = 0
    for (const grupo of producto.grupos) {
      const delGrupo = grupo.opciones.filter((o) => elegidas.has(o.id))
      if (grupo.unica && delGrupo.length !== 1) {
        throw new ErrorPedido(`Elegí ${grupo.nombre.toLowerCase()} para ${producto.nombre}.`)
      }
      for (const o of delGrupo) {
        recargo += o.recargo
        nombres.push(o.nombre)
        elegidas.delete(o.id)
      }
    }
    // Si quedó alguna opción que no corresponde a este producto, el pedido es inválido
    if (elegidas.size > 0) throw new ErrorPedido(`Hay opciones que no van con ${producto.nombre}.`)

    return { productoId: producto.id, cantidad, precioUnitario: producto.precio + recargo, opciones: nombres }
  })
}

// Crear un pedido, en efectivo o con Mercado Pago
pedidosRouter.post('/', async (req, res) => {
  const tipoEntrega = req.body?.tipoEntrega
  if (!['RETIRO', 'ENVIO'].includes(tipoEntrega)) {
    return res.status(400).json({ error: 'Elegí si lo retirás o te lo enviamos.' })
  }
  let direccion = String(req.body?.direccion ?? '').trim().slice(0, 200)
  // Entre calles (obligatorio con envío), piso y depto (opcionales)
  const texto = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
  const entreCalles = texto(req.body?.entreCalles, 80).replace(/^(entre|e\/)\s*/i, '')
  const piso = texto(req.body?.piso, 10)
  const depto = texto(req.body?.depto, 10)
  const notas = String(req.body?.notas ?? '').trim().slice(0, 300) || null

  // Con envío, la ubicación (el pin del mapa) es obligatoria y tiene que estar dentro del radio
  let lat = null
  let lng = null
  if (tipoEntrega === 'ENVIO') {
    lat = Number(req.body?.lat)
    lng = Number(req.body?.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return res.status(400).json({ error: 'Marcá en el mapa dónde te lo llevamos.' })
    }
    if (distanciaKm(NEGOCIO.local, { lat, lng }) > NEGOCIO.radioEnvioKm) {
      return res.status(400).json({ error: `Por ahora llegamos hasta ${NEGOCIO.radioEnvioKm} km del local.` })
    }
    // La dirección que se guarda sale del pin, no de lo que se escribió: así siempre coinciden.
    // Si el buscador no responde, se usa la escrita.
    try {
      const delPin = await direccionDe(lat, lng)
      if (delPin?.texto) direccion = delPin.texto
    } catch {
      // Photon no respondió: seguimos con la dirección escrita
    }
    if (direccion.length < 5) return res.status(400).json({ error: 'Escribí la dirección de entrega.' })
    if (entreCalles.length < 5) return res.status(400).json({ error: 'Contanos entre qué calles está, así el repartidor la encuentra más rápido.' })
    // Todo junto en una línea, así el local y el repartidor lo ven al lado de la dirección
    direccion = [direccion, `entre ${entreCalles}`, piso && `Piso ${piso}`, depto && `Depto ${depto}`].filter(Boolean).join(' · ').slice(0, 200)
  }

  const medioPago = req.body?.medioPago === 'MERCADO_PAGO' ? 'MERCADO_PAGO' : 'EFECTIVO'
  if (medioPago === 'MERCADO_PAGO' && !mpActivo()) {
    return res.status(503).json({ error: 'Mercado Pago no está disponible en este momento. Podés pagar en efectivo.' })
  }

  let items
  try {
    items = await armarItems(req.body?.items)
  } catch (e) {
    if (e instanceof ErrorPedido) return res.status(400).json({ error: e.message })
    throw e
  }

  const subtotal = items.reduce((s, i) => s + i.precioUnitario * i.cantidad, 0)
  const costoEnvio = tipoEntrega === 'ENVIO' ? NEGOCIO.costoEnvio : 0

  const pedido = await prisma.pedido.create({
    data: {
      clienteId: req.usuario.id,
      tipoEntrega,
      medioPago,
      ...(medioPago === 'MERCADO_PAGO' && {
        estadoPago: 'PENDIENTE',
        pagoVenceEl: new Date(Date.now() + NEGOCIO.minutosParaPagar * 60 * 1000),
      }),
      direccion: tipoEntrega === 'ENVIO' ? direccion : null,
      lat,
      lng,
      notas,
      costoEnvio,
      total: subtotal + costoEnvio,
      items: { create: items },
    },
    include: incluirDetalle,
  })
  if (medioPago === 'EFECTIVO') return res.status(201).json({ pedido })

  // Con Mercado Pago: se arma la orden con el total del servidor y se devuelve el link para pagar
  try {
    const orden = await crearOrden(pedido)
    const conPago = await prisma.pedido.update({
      where: { id: pedido.id },
      data: { mpOrdenId: orden.id, urlPago: orden.url },
      include: incluirDetalle,
    })
    res.status(201).json({ pedido: conPago, urlPago: orden.url })
  } catch (error) {
    // Si Mercado Pago no responde, el pedido no sigue: se cancela para que no quede colgado
    await prisma.pedido.update({ where: { id: pedido.id }, data: { estado: 'CANCELADO', pagoVenceEl: null } })
    if (error instanceof ErrorMercadoPago) {
      console.error(error.message)
      return res.status(502).json({ error: 'No pudimos conectar con Mercado Pago. Probá de nuevo o pagá en efectivo.' })
    }
    throw error
  }
})

// Mis pedidos, del más nuevo al más viejo
pedidosRouter.get('/', async (req, res) => {
  await vencerSiToca()
  const pedidos = await prisma.pedido.findMany({
    where: { clienteId: req.usuario.id },
    orderBy: { creadoEn: 'desc' },
    take: 50,
    include: incluirDetalle,
  })
  res.json({ pedidos })
})

// Un pedido mío (si no es del cliente, responde como si no existiera)
pedidosRouter.get('/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(404).json({ error: 'No encontramos ese pedido.' })
  const pedido = await prisma.pedido.findFirst({
    where: { id, clienteId: req.usuario.id },
    include: { ...incluirDetalle, viaje: { include: { pedidos: { select: { id: true, estado: true } } } } },
  })
  if (!pedido) return res.status(404).json({ error: 'No encontramos ese pedido.' })
  // Si espera el pago, le preguntamos a Mercado Pago cómo está (al volver de pagar, por ejemplo)
  if (pedido.estadoPago === 'PENDIENTE') {
    await verificarPago(pedido)
    const actual = await prisma.pedido.findUnique({ where: { id }, select: { estado: true, estadoPago: true, mpPagoId: true } })
    Object.assign(pedido, actual)
  }
  // El viaje completo no se manda: tiene las direcciones de otros clientes
  const { viaje, ...resto } = pedido
  res.json({ pedido: { ...resto, seguimiento: seguimientoCliente(pedido, viaje) } })
})
