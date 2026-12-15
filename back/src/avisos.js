import { prisma } from './db.js'

// Avisos push por el servicio de Expo (llegan al celular aunque la app esté cerrada).
// Si algo falla solo se anota: el pedido sigue su curso igual.
const URL_EXPO = 'https://exp.host/--/api/v2/push/send'

export const tokenPushValido = (t) => typeof t === 'string' && t.length <= 200 && /^Expo(nent)?PushToken\[[^\]\s]+\]$/.test(t)

export async function avisarSalida(pedidos) {
  try {
    const dispositivos = await prisma.dispositivo.findMany({ where: { usuarioId: { in: pedidos.map((p) => p.clienteId) } } })
    const mensajes = pedidos.flatMap((p) =>
      dispositivos
        .filter((d) => d.usuarioId === p.clienteId)
        .map((d) => ({
          to: d.token,
          title: 'Tu pedido salió',
          body: `El repartidor ya tiene tu pedido #${p.id}.`,
          data: { pedidoId: p.id },
          channelId: 'pedidos',
          sound: 'default',
        })),
    )
    if (!mensajes.length) return
    const res = await fetch(URL_EXPO, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(mensajes),
      signal: AbortSignal.timeout(10000),
    })
    const { data } = await res.json()
    // Los celulares que desinstalaron la app se borran de la lista
    const viejos = (data ?? []).flatMap((r, i) => (r.details?.error === 'DeviceNotRegistered' ? [mensajes[i].to] : []))
    if (viejos.length) await prisma.dispositivo.deleteMany({ where: { token: { in: viejos } } })
  } catch (error) {
    console.error(`No se pudo mandar el aviso de salida: ${error.message}`)
  }
}
