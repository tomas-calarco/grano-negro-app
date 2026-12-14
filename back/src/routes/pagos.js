import { Router } from 'express'
import { buscarOrden, firmaValida, mpActivo } from '../pagos/mercadopago.js'
import { registrarOrden } from '../pagos/pagos.js'

export const pagosRouter = Router()

const idOrdenValido = (id) => /^[A-Za-z0-9]{1,64}$/.test(id)

// POST /api/pagos/mercadopago: el aviso (webhook) que manda Mercado Pago cuando cambia una orden.
// Solo llega cuando el servidor está publicado (en tu compu, localhost no es público).
// No le creemos al aviso: con el id de la orden le preguntamos a Mercado Pago cómo está.
pagosRouter.post('/mercadopago', async (req, res) => {
  const tipo = req.body?.type ?? req.query.type
  const idOrden = String(req.query['data.id'] ?? req.body?.data?.id ?? '')
  if (tipo !== 'order' || !idOrdenValido(idOrden)) return res.json({ ok: true })
  if (!mpActivo()) return res.status(503).json({ error: 'Mercado Pago no está configurado.' })
  if (!firmaValida(req, idOrden)) return res.status(401).json({ error: 'Firma inválida.' })
  try {
    const orden = await buscarOrden(idOrden)
    if (orden) await registrarOrden(orden)
    res.json({ ok: true })
  } catch (error) {
    // Con error, Mercado Pago vuelve a avisar más tarde
    console.error(`Aviso de Mercado Pago (orden ${idOrden}): ${error.message}`)
    res.status(500).json({ error: 'No se pudo procesar el aviso.' })
  }
})
