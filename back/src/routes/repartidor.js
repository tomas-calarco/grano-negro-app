import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth } from '../auth.js'

export const repartidorRouter = Router()

// Cada repartidor ve solo los pedidos que tiene asignados
repartidorRouter.get('/pedidos', requerirAuth('REPARTIDOR'), async (req, res) => {
  const pedidos = await prisma.pedido.findMany({
    where: { repartidorId: req.usuario.id, estado: { in: ['EN_PREPARACION', 'LISTO', 'EN_CAMINO'] } },
    orderBy: { creadoEn: 'asc' },
    include: {
      cliente: { select: { nombre: true, telefono: true } },
      items: { include: { producto: { select: { nombre: true } } } },
    },
  })
  res.json({ pedidos })
})
