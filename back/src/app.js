import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import { authRouter } from './routes/auth.js'
import { cartaRouter } from './routes/carta.js'
import { repartidorRouter } from './routes/repartidor.js'
import { pedidosRouter } from './routes/pedidos.js'
import { localRouter } from './routes/local.js'
import { geoRouter } from './routes/geo.js'
import { demoRouter } from './routes/demo.js'
import { pagosRouter } from './routes/pagos.js'
import { mpActivo } from './pagos/mercadopago.js'
import { NEGOCIO } from './config.js'

export const app = express()
// En Vercel hay un intermediario adelante: así req.ip es la de cada visitante (límite de intentos del login)
if (process.env.VERCEL) app.set('trust proxy', 1)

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
app.use('/api/pedidos', pedidosRouter)
app.use('/api/local', localRouter)
app.use('/api/geo', geoRouter)
app.use('/api/pagos', pagosRouter)
app.use('/api/demo', demoRouter)

// Reglas públicas que la app muestra (el servidor igual las vuelve a aplicar)
app.get('/api/negocio', (req, res) =>
  res.json({ costoEnvio: NEGOCIO.costoEnvio, local: NEGOCIO.local, radioEnvioKm: NEGOCIO.radioEnvioKm, mercadoPago: mpActivo() }),
)

app.use((req, res) => res.status(404).json({ error: 'No encontrado.' }))

// Errores no previstos: se registran en el servidor y al cliente va un mensaje genérico
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Algo salió mal. Probá de nuevo.' })
})
