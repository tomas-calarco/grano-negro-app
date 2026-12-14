import jwt from 'jsonwebtoken'

const SECRET = process.env.JWT_SECRET
if (!SECRET || SECRET.length < 32) {
  throw new Error('Falta JWT_SECRET en el .env (mínimo 32 caracteres). Mirá .env.example.')
}

export function firmarToken(usuario) {
  return jwt.sign({ rol: usuario.rol }, SECRET, { subject: String(usuario.id), expiresIn: '7d' })
}

// Middleware: exige un token válido y, si se pasan roles, que el usuario tenga uno de ellos.
// El rol sale del token firmado por el servidor, no de lo que mande el navegador.
export function requerirAuth(...roles) {
  return (req, res, next) => {
    const [tipo, token] = (req.headers.authorization ?? '').split(' ')
    if (tipo !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Tenés que iniciar sesión.' })
    }
    try {
      const datos = jwt.verify(token, SECRET)
      req.usuario = { id: Number(datos.sub), rol: datos.rol }
    } catch {
      return res.status(401).json({ error: 'Tu sesión venció. Volvé a entrar.' })
    }
    if (roles.length && !roles.includes(req.usuario.rol)) {
      return res.status(403).json({ error: 'No tenés permiso para ver esto.' })
    }
    next()
  }
}
