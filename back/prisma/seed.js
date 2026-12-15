// Deja la base como recién hecha: la carta, las cuentas demo y pedidos de ejemplo.
// Se puede correr varias veces: BORRA todos los pedidos y vuelve a cargar el ejemplo.
import 'dotenv/config'

const { prisma } = await import('../src/db.js')
const { reiniciarDemo } = await import('../src/demo/reiniciar.js')

try {
  const { productos, pedidos } = await reiniciarDemo()
  console.log(`Demo lista: ${productos} productos y ${pedidos} pedidos de ejemplo.`)
} catch (e) {
  console.error(e)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
