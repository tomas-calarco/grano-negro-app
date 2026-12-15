import { prisma } from './db.js'

// Promedio y cantidad de calificaciones de cada repartidor: Map(id → { promedio, cantidad })
export async function promedios(repartidorIds) {
  const filas = await prisma.calificacion.groupBy({
    by: ['repartidorId'],
    where: { repartidorId: { in: repartidorIds } },
    _avg: { estrellas: true },
    _count: true,
  })
  return new Map(filas.map((f) => [f.repartidorId, { promedio: Math.round(f._avg.estrellas * 10) / 10, cantidad: f._count }]))
}

export const SIN_CALIFICAR = { promedio: null, cantidad: 0 }
