// Carga la carta de Grano Negro y las tres cuentas demo.
// Se puede correr varias veces: borra todo y vuelve a crearlo.
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { prisma } from '../src/db.js'

// Cuentas demo PÚBLICAS para probar la app (no son secretos: están en el README).
const CUENTAS_DEMO = [
  { email: 'cliente@grano-negro.test', nombre: 'Clara Cliente', rol: 'CLIENTE' }, // PLACEHOLDER
  { email: 'repartidor@grano-negro.test', nombre: 'Rami Repartidor', rol: 'REPARTIDOR' }, // PLACEHOLDER
  // Segunda repartidora: así el panel tiene entre quién elegir al sugerir
  { email: 'repartidora@grano-negro.test', nombre: 'Vale Repartidora', rol: 'REPARTIDOR' }, // PLACEHOLDER
  { email: 'local@grano-negro.test', nombre: 'Grano Negro (local)', rol: 'LOCAL' },
]
const PASSWORD_DEMO = 'demo1234'

// Todos los precios son PLACEHOLDER (pesos argentinos, sin centavos).
const GRUPOS = [
  {
    nombre: 'Tamaño', unica: true, orden: 1,
    opciones: [['Chico', 0], ['Mediano', 800], ['Grande', 1500]],
  },
  {
    nombre: 'Leche', unica: true, orden: 2,
    opciones: [['Entera', 0], ['Descremada', 0], ['Avena', 900], ['Almendras', 900]],
  },
  {
    nombre: 'Extras', unica: false, orden: 3,
    opciones: [['Shot extra', 1200]],
  },
]

const CARTA = [
  {
    categoria: 'Cafés', sumaSello: true,
    productos: [
      { nombre: 'Espresso', descripcion: 'Corto, intenso y con crema avellana.', precio: 3500, imagen: '/img/espresso.webp', grupos: ['Extras'] },
      { nombre: 'Americano', descripcion: 'Espresso estirado con agua caliente.', precio: 3800, grupos: ['Tamaño', 'Extras'] },
      { nombre: 'Cortado', descripcion: 'Espresso con un toque de leche texturizada.', precio: 4000, grupos: ['Leche', 'Extras'] },
      { nombre: 'Flat white', descripcion: 'Doble ristretto y leche sedosa, con firma en la espuma.', precio: 5200, imagen: '/img/flat-white.webp', grupos: ['Tamaño', 'Leche', 'Extras'] },
      { nombre: 'Latte', descripcion: 'Suave, con mucha leche y espuma fina.', precio: 5000, grupos: ['Tamaño', 'Leche', 'Extras'] },
      { nombre: 'Capuchino', descripcion: 'Partes iguales de espresso, leche y espuma.', precio: 5000, grupos: ['Tamaño', 'Leche', 'Extras'] },
    ],
  },
  {
    categoria: 'Pastelería',
    productos: [
      { nombre: 'Medialuna de manteca', descripcion: 'Hojaldrada, dorada y recién horneada.', precio: 2000, imagen: '/img/medialuna.webp' },
      { nombre: 'Alfajor de maicena', descripcion: 'Con dulce de leche y coco rallado.', precio: 2500 },
      { nombre: 'Budín de limón', descripcion: 'Porción húmeda con glaseado cítrico.', precio: 3000 },
    ],
  },
  {
    categoria: 'Para llevar',
    productos: [
      { nombre: 'Granos para llevar', descripcion: 'Bolsa de 250 g de nuestro tostado de la semana.', precio: 14000, imagen: '/img/granos.webp' },
    ],
  },
]

async function main() {
  // Borrar en orden por las relaciones
  await prisma.itemPedido.deleteMany()
  await prisma.pedido.deleteMany()
  await prisma.viaje.deleteMany()
  await prisma.producto.deleteMany()
  await prisma.categoria.deleteMany()
  await prisma.opcion.deleteMany()
  await prisma.grupoOpciones.deleteMany()
  await prisma.usuario.deleteMany()

  const passwordHash = await bcrypt.hash(PASSWORD_DEMO, 10)
  for (const cuenta of CUENTAS_DEMO) {
    await prisma.usuario.create({ data: { ...cuenta, passwordHash } })
  }

  const grupoIds = {}
  for (const g of GRUPOS) {
    const grupo = await prisma.grupoOpciones.create({
      data: {
        nombre: g.nombre, unica: g.unica, orden: g.orden,
        opciones: { create: g.opciones.map(([nombre, recargo]) => ({ nombre, recargo })) },
      },
    })
    grupoIds[g.nombre] = grupo.id
  }

  for (const [i, cat] of CARTA.entries()) {
    await prisma.categoria.create({
      data: {
        nombre: cat.categoria,
        orden: i,
        sumaSello: cat.sumaSello ?? false,
        productos: {
          create: cat.productos.map((p, j) => ({
            nombre: p.nombre,
            descripcion: p.descripcion,
            precio: p.precio,
            imagen: p.imagen ?? null,
            orden: j,
            grupos: { connect: (p.grupos ?? []).map((n) => ({ id: grupoIds[n] })) },
          })),
        },
      },
    })
  }

  console.log('Seed listo: 4 cuentas demo, carta con', CARTA.flatMap((c) => c.productos).length, 'productos.')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
