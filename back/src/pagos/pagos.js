import { prisma } from '../db.js'
import { buscarOrden, buscarOrdenPagadaDe, estaPagada, mpActivo } from './mercadopago.js'

// Lo que pasa con un pedido de Mercado Pago cuando se paga o cuando vence.
// Todo se puede repetir sin problema: si Mercado Pago avisa dos veces el mismo pago, el resultado es el mismo.

// Cancela un pedido que sigue esperando el pago. Devuelve true si lo canceló.
async function cancelarSinPago(id, estadoPago = 'PENDIENTE') {
  const { count } = await prisma.pedido.updateMany({
    where: { id, estadoPago: 'PENDIENTE', estado: 'RECIBIDO' },
    data: { estado: 'CANCELADO', estadoPago, pagoVenceEl: null },
  })
  return count === 1
}

// Recibe una orden consultada a Mercado Pago (nunca lo que manda el navegador) y la aplica a su pedido.
// - Pagada: el pago queda Aprobado y recién ahí el local ve el pedido.
// - Cancelada o vencida: el pedido se cancela.
// - Rechazada: el pedido sigue esperando (el cliente puede probar con otra tarjeta) hasta que vence.
export async function registrarOrden(orden) {
  const id = Number(orden?.external_reference)
  if (!Number.isInteger(id) || id <= 0) return null
  const pedido = await prisma.pedido.findUnique({ where: { id } })
  if (!pedido || pedido.medioPago !== 'MERCADO_PAGO') return null
  // La orden tiene que ser la que armamos para este pedido
  if (pedido.mpOrdenId && orden.id !== pedido.mpOrdenId) return pedido

  if (orden.status === 'canceled' || orden.status === 'expired') {
    await cancelarSinPago(id)
    return pedido
  }
  if (!estaPagada(orden)) return pedido

  // En pesos, por el total que calculó el servidor, y lo pagado tiene que cubrirlo
  if (orden.currency !== 'ARS' || Math.round(Number(orden.total_amount)) !== pedido.total || !(Number(orden.total_paid_amount) >= pedido.total)) {
    console.error(`Orden ${orden.id} del pedido ${id}: el monto pagado no coincide con el total. No se marca como pagado.`)
    return pedido
  }
  const pago = orden.transactions?.payments?.find((p) => p.status === 'processed') ?? orden.transactions?.payments?.[0]
  const idPago = String(pago?.id ?? orden.id)
  try {
    await prisma.pedido.updateMany({
      where: { id, estadoPago: 'PENDIENTE' },
      data: { estadoPago: 'APROBADO', mpPagoId: idPago, pagoVenceEl: null },
    })
    // Si se pagó un pedido que ya se había cancelado por vencer, queda anotado para devolver la plata
    if (pedido.estado === 'CANCELADO') console.error(`Pedido ${id}: se pagó después de cancelarse (pago ${idPago}). Hay que devolverlo.`)
  } catch (error) {
    if (error.code !== 'P2002') throw error // ese pago ya estaba registrado en otro pedido
  }
  return prisma.pedido.findUnique({ where: { id } })
}

// Consulta a Mercado Pago cómo está el pago de un pedido (cuando el cliente vuelve o mira su pedido).
// Como mucho una vez cada 5 segundos por pedido, para no consultar de más.
const ultimaConsulta = new Map()
export async function verificarPago(pedido) {
  if (!mpActivo() || pedido.medioPago !== 'MERCADO_PAGO' || pedido.estadoPago !== 'PENDIENTE' || !pedido.mpOrdenId) return
  const ahora = Date.now()
  if (ahora - (ultimaConsulta.get(pedido.id) ?? 0) < 5000) return
  ultimaConsulta.set(pedido.id, ahora)
  try {
    const orden = await buscarOrden(pedido.mpOrdenId)
    if (orden) await registrarOrden(orden)
    if (pedido.pagoVenceEl && new Date(pedido.pagoVenceEl) < new Date()) await vencerUno(pedido)
  } catch (error) {
    console.error(`No se pudo verificar el pago del pedido ${pedido.id}: ${error.message}`)
  }
}

async function vencerUno(pedido) {
  if (mpActivo() && pedido.mpOrdenId) {
    const orden = await buscarOrdenPagadaDe(pedido)
    if (orden) return registrarOrden(orden)
  }
  return cancelarSinPago(pedido.id)
}

// Cancela los pedidos que no se pagaron a tiempo. Se llama "de paso" (al listar pedidos), una vez por minuto como mucho.
let ultimaRevision = 0
export async function vencerSiToca() {
  if (Date.now() - ultimaRevision < 60_000) return
  ultimaRevision = Date.now()
  try {
    const vencidos = await prisma.pedido.findMany({
      where: { estadoPago: 'PENDIENTE', estado: 'RECIBIDO', pagoVenceEl: { lt: new Date() } },
      take: 50,
    })
    for (const p of vencidos) {
      try {
        await vencerUno(p)
      } catch (error) {
        console.error(`No se pudo revisar el vencimiento del pedido ${p.id}: ${error.message}`)
      }
    }
  } catch (error) {
    console.error(`No se pudieron revisar los pagos vencidos: ${error.message}`)
  }
}
