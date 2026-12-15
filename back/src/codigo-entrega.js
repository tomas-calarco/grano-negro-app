import { randomInt } from 'node:crypto'
import { prisma } from './db.js'
import { NEGOCIO } from './config.js'

// Código de entrega: el cliente lo ve en su pedido y se lo dice al repartidor en la puerta.
// El servidor lo crea y lo compara. Nunca se le manda al repartidor ni al panel.

export const nuevoCodigo = () => String(randomInt(10000)).padStart(4, '0')

// Para las consultas del repartidor y del local: saca el código de la respuesta
export const sinCodigo = { codigoEntrega: true, intentosCodigo: true, codigoBloqueadoHasta: true }

const bloqueado = (hasta) => {
  const minutos = Math.max(1, Math.ceil((new Date(hasta) - Date.now()) / 60000))
  return { status: 429, error: `Demasiados intentos. Probá de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} o llamá al local.` }
}

// Comprueba el código que escribió el repartidor. Devuelve null si está bien, o { status, error }.
export async function comprobarCodigo(pedidoId, codigo) {
  if (typeof codigo !== 'string' || !/^\d{4}$/.test(codigo)) {
    return { status: 400, error: 'Pedile al cliente el código de 4 números.' }
  }
  const { codigoBloqueadoHasta: hasta } = await prisma.pedido.findUniqueOrThrow({ where: { id: pedidoId }, select: { codigoBloqueadoHasta: true } })
  if (hasta && hasta > new Date()) return bloqueado(hasta)
  // Terminó el bloqueo: vuelven a contar los intentos desde cero
  if (hasta) {
    await prisma.pedido.updateMany({ where: { id: pedidoId, codigoBloqueadoHasta: hasta }, data: { intentosCodigo: 0, codigoBloqueadoHasta: null } })
  }
  // El intento se cuenta antes de comparar: muchos pedidos a la vez no pueden saltear el límite
  const [p] = await prisma.pedido.updateManyAndReturn({
    where: { id: pedidoId, intentosCodigo: { lt: NEGOCIO.intentosCodigo } },
    data: { intentosCodigo: { increment: 1 } },
    select: { codigoEntrega: true, intentosCodigo: true },
  })
  const finBloqueo = new Date(Date.now() + NEGOCIO.minutosBloqueoCodigo * 60 * 1000)
  if (!p) return bloqueado(finBloqueo)
  if (p.codigoEntrega === codigo) return null
  const quedan = NEGOCIO.intentosCodigo - p.intentosCodigo
  if (quedan <= 0) {
    await prisma.pedido.update({ where: { id: pedidoId }, data: { codigoBloqueadoHasta: finBloqueo } })
    return bloqueado(finBloqueo)
  }
  return { status: 400, error: `Ese código no es. Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}.` }
}
