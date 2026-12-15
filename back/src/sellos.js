import { prisma } from './db.js'
import { NEGOCIO } from './config.js'

// Tarjeta de sellos: un sello por cada café pagado y entregado; al juntar 9, el 10.º es gratis.
// No se guarda un contador: se calcula siempre a partir de los pedidos, así no se puede desfasar.
// Un café gratis usado en un pedido que después se cancela vuelve solo a la tarjeta.

// Cuentas puras (sin base de datos)
export function calcularTarjeta(items) {
  const meta = NEGOCIO.sellosParaGratis
  let ganados = 0
  let usados = 0
  for (const i of items) {
    if (i.estado === 'ENTREGADO') ganados += i.cantidad - i.gratis // el café gratis no suma sello
    if (i.estado !== 'CANCELADO') usados += i.gratis
  }
  const disponibles = Math.max(0, ganados - usados * meta)
  const gratis = Math.floor(disponibles / meta)
  return { meta, sellos: disponibles % meta, gratis }
}

export async function tarjetaDe(clienteId, db = prisma) {
  const items = await db.itemPedido.findMany({
    where: { sumaSello: true, pedido: { clienteId } },
    select: { cantidad: true, gratis: true, pedido: { select: { estado: true } } },
  })
  return calcularTarjeta(items.map((i) => ({ cantidad: i.cantidad, gratis: i.gratis, estado: i.pedido.estado })))
}

// Marca como gratis una unidad del café más caro del pedido. Devuelve el descuento, o 0 si no hay cafés.
export function aplicarCafeGratis(items) {
  const cafes = items.filter((i) => i.sumaSello)
  if (!cafes.length) return 0
  const elegido = cafes.reduce((a, b) => (b.precioUnitario > a.precioUnitario ? b : a))
  elegido.gratis = 1
  return elegido.precioUnitario
}
