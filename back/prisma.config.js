import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.js',
  },
  datasource: {
    // Las migraciones usan la conexión directa (sin pooling) si está; la app usa DATABASE_URL
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
  },
})
