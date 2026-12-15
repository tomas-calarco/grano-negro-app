// Se corre en cada publicación de Vercel. Solo la versión de producción aplica las migraciones pendientes:
// una versión de prueba (preview) no toca la base.
import { execSync } from 'node:child_process'

if (process.env.VERCEL_ENV === 'production') {
  console.log('Aplicando migraciones pendientes a la base…')
  execSync('npx prisma migrate deploy', { stdio: 'inherit' })
} else {
  console.log(`Versión "${process.env.VERCEL_ENV ?? 'local'}": no se aplican migraciones.`)
}
