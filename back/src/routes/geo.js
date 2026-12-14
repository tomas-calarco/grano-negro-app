import { Router } from 'express'
import { requerirAuth } from '../auth.js'
import { buscarDirecciones, direccionDe } from '../geo.js'

export const geoRouter = Router()

// Solo para clientes logueados (al armar un pedido con envío)
geoRouter.use(requerirAuth('CLIENTE'))

// Límite simple por usuario para no abusar del servicio gratuito: 30 consultas por minuto
const consultas = new Map()
geoRouter.use((req, res, next) => {
  const ahora = Date.now()
  const lista = (consultas.get(req.usuario.id) ?? []).filter((t) => ahora - t < 60_000)
  if (lista.length >= 30) return res.status(429).json({ error: 'Demasiadas búsquedas seguidas. Esperá un momento.' })
  lista.push(ahora)
  consultas.set(req.usuario.id, lista)
  next()
})

geoRouter.get('/buscar', async (req, res) => {
  const texto = String(req.query.q ?? '').trim().slice(0, 100)
  if (texto.length < 3) return res.json({ resultados: [] })
  try {
    res.json({ resultados: await buscarDirecciones(texto) })
  } catch {
    res.status(503).json({ error: 'El buscador de direcciones no responde. Marcá tu casa en el mapa.' })
  }
})

geoRouter.get('/inversa', async (req, res) => {
  const lat = Number(req.query.lat)
  const lng = Number(req.query.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(400).json({ error: 'Punto inválido.' })
  try {
    res.json({ resultado: await direccionDe(lat, lng) })
  } catch {
    res.status(503).json({ error: 'No pudimos buscar la dirección de ese punto. Escribila a mano.' })
  }
})
