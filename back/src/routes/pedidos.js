import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth } from '../auth.js'
import { NEGOCIO } from '../config.js'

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

// Crear un pedido (pago en efectivo; Mercado Pago llega en la etapa 5)
pedidosRouter.post('/', async (req, res) => {
  const tipoEntrega = req.body?.tipoEntrega
  if (!['RETIRO', 'ENVIO'].includes(tipoEntrega)) {
    return res.status(400).json({ error: 'Elegí si lo retirás o te lo enviamos.' })
  }
  const direccion = String(req.body?.direccion ?? '').trim().slice(0, 200)
  if (tipoEntrega === 'ENVIO' && direccion.length < 5) {
    return res.status(400).json({ error: 'Escribí la dirección de entrega.' })
  }
  const notas = String(req.body?.notas ?? '').trim().slice(0, 300) || null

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
      medioPago: 'EFECTIVO',
      direccion: tipoEntrega === 'ENVIO' ? direccion : null,
      notas,
      costoEnvio,
      total: subtotal + costoEnvio,
      items: { create: items },
    },
    include: incluirDetalle,
  })
  res.status(201).json({ pedido })
})

// Mis pedidos, del más nuevo al más viejo
pedidosRouter.get('/', async (req, res) => {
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
    include: incluirDetalle,
  })
  if (!pedido) return res.status(404).json({ error: 'No encontramos ese pedido.' })
  res.json({ pedido })
})
