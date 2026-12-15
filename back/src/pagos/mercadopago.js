import { createHmac, timingSafeEqual } from 'node:crypto'

// Habla con la API de Orders de Mercado Pago (Checkout Pro) con fetch, sin librerías extra.
// Es la misma lógica de la tienda online, adaptada a Grano Negro.
// Docs: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order
// El token (MP_ACCESS_TOKEN) solo vive en el servidor: la app nunca lo ve.
// Una orden está pagada cuando su estado es "processed" y el detalle "accredited".

const API = 'https://api.mercadopago.com'

export const mpActivo = () => Boolean(process.env.MP_ACCESS_TOKEN)
const urlApp = () => (process.env.URL_APP || 'http://localhost:8081').replace(/\/$/, '')

export class ErrorMercadoPago extends Error {}

async function pedirMp(ruta, { metodo = 'GET', datos, idempotencia } = {}) {
  let respuesta
  try {
    respuesta = await fetch(`${API}${ruta}`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        accept: 'application/json',
        ...(datos && { 'Content-Type': 'application/json' }),
        // Si el mismo pedido de creación se manda dos veces, Mercado Pago no crea dos órdenes
        ...(idempotencia && { 'X-Idempotency-Key': idempotencia }),
      },
      body: datos ? JSON.stringify(datos) : undefined,
      signal: AbortSignal.timeout(10000),
    })
  } catch (error) {
    throw new ErrorMercadoPago(`No se pudo conectar con Mercado Pago: ${error.message}`)
  }
  const cuerpo = await respuesta.json().catch(() => ({}))
  if (respuesta.status === 404) return null
  if (!respuesta.ok) {
    // Solo anotamos el código y el motivo, nunca el token
    const detalle = cuerpo.errors?.map((e) => `${e.code}: ${e.message}`).join('; ') || cuerpo.message || cuerpo.error || 'sin detalle'
    throw new ErrorMercadoPago(`Mercado Pago respondió ${respuesta.status}: ${detalle}`)
  }
  return cuerpo
}

// Los montos van como texto con dos decimales ("7500.00")
const monto = (pesos) => `${pesos}.00`

// Arma la orden con los precios que guardó el servidor en el pedido. Devuelve { id, url }.
export async function crearOrden(pedido) {
  // Al volver de pagar, la app abre el detalle del pedido, que confirma el pago con el servidor
  const vuelta = `${urlApp()}/cliente/pedido/${pedido.id}`
  const minutos = Math.max(1, Math.round((new Date(pedido.pagoVenceEl) - Date.now()) / 60000))
  // El café gratis de la tarjeta de sellos no se manda: los ítems tienen que sumar el total
  const items = pedido.items
    .filter((i) => i.cantidad > i.gratis)
    .map((i) => ({
      external_code: String(i.productoId),
      title: i.producto.nombre,
      quantity: i.cantidad - i.gratis,
      unit_price: monto(i.precioUnitario),
    }))
  if (pedido.costoEnvio > 0) items.push({ external_code: 'envio', title: 'Envío', quantity: 1, unit_price: monto(pedido.costoEnvio) })

  const orden = await pedirMp('/v1/orders', {
    metodo: 'POST',
    idempotencia: `grano-negro-pedido-${pedido.id}`,
    datos: {
      type: 'online',
      processing_mode: 'manual', // lo que pide la documentación para Checkout Pro
      external_reference: String(pedido.id), // así, cuando llega un pago, sabemos de qué pedido es
      total_amount: monto(pedido.total),
      description: `Pedido #${pedido.id} · Grano Negro`,
      expiration_time: `PT${minutos}M`,
      items,
      config: {
        online: {
          success_url: vuelta,
          failure_url: vuelta,
          pending_url: vuelta,
          // La vuelta automática solo funciona con direcciones públicas (https)
          ...(vuelta.startsWith('https://') && { auto_return: 'approved' }),
        },
        // Sin efectivo en Rapipago o Pago Fácil: se acredita días después y el café se enfría
        payment_method: { not_allowed_types: ['ticket', 'atm'] },
      },
    },
  })
  return { id: orden.id, url: orden.checkout_url }
}

// Trae una orden por su id. Devuelve null si no existe.
export function buscarOrden(id) {
  return pedirMp(`/v1/orders/${encodeURIComponent(id)}`)
}

// Busca si un pedido tiene una orden pagada (por si el aviso de Mercado Pago no llegó)
export async function buscarOrdenPagadaDe(pedido) {
  const desde = new Date(new Date(pedido.creadoEn).getTime() - 60 * 60 * 1000).toISOString()
  const parametros = new URLSearchParams({
    begin_date: desde,
    end_date: new Date().toISOString(),
    external_reference: String(pedido.id),
    status: 'processed',
  })
  const resultado = await pedirMp(`/v1/orders?${parametros}`)
  return resultado?.data?.find((o) => estaPagada(o)) ?? null
}

export const estaPagada = (orden) => orden?.status === 'processed' && orden?.status_detail === 'accredited'

// Comprueba la firma de un aviso (webhook): que lo mandó Mercado Pago y no cualquiera
export function firmaValida(req, idDato) {
  const secreto = process.env.MP_WEBHOOK_SECRET
  if (!secreto) return true // sin clave configurada no se comprueba (igual cada orden se consulta a Mercado Pago)
  const firma = String(req.get('x-signature') ?? '')
  const partes = Object.fromEntries(firma.split(',').map((p) => p.split('=').map((x) => x.trim())))
  if (!partes.ts || !partes.v1) return false
  const idRequest = req.get('x-request-id')
  const id = /^[a-z0-9]+$/i.test(idDato) ? idDato.toLowerCase() : idDato
  const manifiesto = `id:${id};${idRequest ? `request-id:${idRequest};` : ''}ts:${partes.ts};`
  const esperada = createHmac('sha256', secreto).update(manifiesto).digest('hex')
  const a = Buffer.from(esperada)
  const b = Buffer.from(partes.v1)
  return a.length === b.length && timingSafeEqual(a, b)
}
