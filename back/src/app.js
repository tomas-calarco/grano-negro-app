import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import { authRouter } from './routes/auth.js'
import { cartaRouter } from './routes/carta.js'
import { repartidorRouter } from './routes/repartidor.js'

export const app = express()

const origenes = (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean)
app.use(cors({ origin: origenes }))
app.use(express.json({ limit: '100kb' }))
app.disable('x-powered-by')

// Fotos de producto
app.use('/img', express.static(fileURLToPath(new URL('../public/img', import.meta.url)), { maxAge: '7d' }))

app.get('/api/salud', (req, res) => res.json({ ok: true }))
app.use('/api/auth', authRouter)
app.use('/api/carta', cartaRouter)
app.use('/api/repartidor', repartidorRouter)

app.use((req, res) => res.status(404).json({ error: 'No encontrado.' }))

// Errores no previstos: se registran en el servidor y al cliente va un mensaje genérico
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Algo salió mal. Probá de nuevo.' })
})
