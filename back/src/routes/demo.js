import { createHash, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { reiniciarDemo } from '../demo/reiniciar.js'

export const demoRouter = Router()

const resumen = (texto) => createHash('sha256').update(texto).digest()

// GET /api/demo/reiniciar: lo llama Vercel una vez por noche (ver "crons" en vercel.json).
// Vercel manda la clave CRON_SECRET en el encabezado. Sin clave configurada, la ruta no hace nada.
demoRouter.get('/reiniciar', async (req, res) => {
  const secreto = process.env.CRON_SECRET
  const recibido = String(req.get('authorization') ?? '')
  if (!secreto || secreto.length < 16 || !timingSafeEqual(resumen(recibido), resumen(`Bearer ${secreto}`))) {
    return res.status(401).json({ error: 'No autorizado.' })
  }
  res.json({ ok: true, ...(await reiniciarDemo()) })
})
