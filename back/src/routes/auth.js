import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../db.js'
import { firmarToken, requerirAuth } from '../auth.js'

export const authRouter = Router()

// Límite simple de intentos por IP para frenar ataques de fuerza bruta
const intentos = new Map()
const VENTANA_MS = 15 * 60 * 1000
const MAX_INTENTOS = 20

function limitarIntentos(req, res, next) {
  const ahora = Date.now()
  const registro = intentos.get(req.ip)
  if (!registro || ahora - registro.desde > VENTANA_MS) {
    intentos.set(req.ip, { desde: ahora, cantidad: 1 })
    return next()
  }
  registro.cantidad++
  if (registro.cantidad > MAX_INTENTOS) {
    return res.status(429).json({ error: 'Demasiados intentos. Probá de nuevo en unos minutos.' })
  }
  next()
}

function usuarioPublico(u) {
  return { id: u.id, email: u.email, nombre: u.nombre, rol: u.rol }
}

authRouter.post('/login', limitarIntentos, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const password = String(req.body?.password ?? '')
  if (!email || !password) {
    return res.status(400).json({ error: 'Completá el email y la contraseña.' })
  }
  const usuario = await prisma.usuario.findUnique({ where: { email } })
  const ok = usuario && (await bcrypt.compare(password, usuario.passwordHash))
  if (!ok) {
    // Mismo mensaje si falla el email o la contraseña, para no dar pistas
    return res.status(401).json({ error: 'El email o la contraseña no coinciden.' })
  }
  res.json({ token: firmarToken(usuario), usuario: usuarioPublico(usuario) })
})

authRouter.get('/yo', requerirAuth(), async (req, res) => {
  const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id } })
  if (!usuario) return res.status(401).json({ error: 'Tu sesión venció. Volvé a entrar.' })
  res.json({ usuario: usuarioPublico(usuario) })
})
