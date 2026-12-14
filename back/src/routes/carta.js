import { Router } from 'express'
import { prisma } from '../db.js'

export const cartaRouter = Router()

// La carta es pública: la ve cualquiera, con o sin sesión
cartaRouter.get('/', async (req, res) => {
  const categorias = await prisma.categoria.findMany({
    orderBy: { orden: 'asc' },
    include: {
      productos: {
        where: { disponible: true },
        orderBy: { orden: 'asc' },
        include: {
          grupos: {
            orderBy: { orden: 'asc' },
            include: { opciones: { orderBy: { recargo: 'asc' } } },
          },
        },
      },
    },
  })
  res.json({ categorias })
})
