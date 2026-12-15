// Entrada de la API en Vercel: todo lo que empieza con /api lo atiende esta función (ver "rewrites" en vercel.json).
// Es la misma app de Express que corre en tu compu. Las fotos de public/ las sirve Vercel directo.
import { app } from '../src/app.js'

export default app
