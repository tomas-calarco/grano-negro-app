// Datos de ejemplo de la demo: la carta, las cuentas y algunos pedidos. Todo inventado (PLACEHOLDER).

// Cuentas demo PÚBLICAS para probar la app (no son secretos: están en el README).
export const CUENTAS_DEMO = [
  { email: 'cliente@grano-negro.test', nombre: 'Clara Cliente', rol: 'CLIENTE' }, // PLACEHOLDER
  { email: 'repartidor@grano-negro.test', nombre: 'Rami Repartidor', rol: 'REPARTIDOR' }, // PLACEHOLDER
  // Segunda repartidora: así el panel tiene entre quién elegir al sugerir
  { email: 'repartidora@grano-negro.test', nombre: 'Vale Repartidora', rol: 'REPARTIDOR' }, // PLACEHOLDER
  { email: 'local@grano-negro.test', nombre: 'Grano Negro (local)', rol: 'LOCAL' },
]
export const PASSWORD_DEMO = 'demo1234'

// Todos los precios son PLACEHOLDER (pesos argentinos, sin centavos).
export const GRUPOS = [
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

export const CARTA = [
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

// Clientes inventados para que el panel no muestre siempre a la misma persona. No pueden entrar a la app.
export const CLIENTES_DE_RELLENO = [
  { email: 'bruno@grano-negro.test', nombre: 'Bruno Ejemplo' }, // PLACEHOLDER
  { email: 'lola@grano-negro.test', nombre: 'Lola Ejemplo' }, // PLACEHOLDER
]

const BORGES = { direccion: 'Jorge Luis Borges 1989, Palermo · entre Gurruchaga y Armenia', lat: -34.5862, lng: -58.4262 }
const HONDURAS = { direccion: 'Honduras 4870, Palermo · entre Gurruchaga y Armenia · Piso 3 · Depto B', lat: -34.5901, lng: -58.4279 }
const DIA = 24 * 60

// cliente y repartidor: la parte del email antes de la arroba.
// Los entregados le dejan a Clara 12 sellos: un café gratis listo para usar y 3 para el próximo.
export const PEDIDOS_DEMO = [
  { cliente: 'cliente', estado: 'ENTREGADO', haceMin: 6 * DIA, envio: BORGES, repartidor: 'repartidor', items: [['Latte', 3, ['Mediano', 'Entera']], ['Medialuna de manteca', 3]], calificacion: { estrellas: 5, comentario: 'Llegó caliente y súper amable.' } },
  { cliente: 'cliente', estado: 'ENTREGADO', haceMin: 4 * DIA, envio: HONDURAS, repartidor: 'repartidora', items: [['Flat white', 4, ['Grande', 'Avena']]], calificacion: { estrellas: 5, comentario: 'Rapidísima, gracias.' } },
  { cliente: 'bruno', estado: 'ENTREGADO', haceMin: 3 * DIA, envio: HONDURAS, repartidor: 'repartidor', items: [['Capuchino', 1, ['Chico', 'Entera']], ['Budín de limón', 1]], calificacion: { estrellas: 4, comentario: 'Todo bien, tardó un poco.' } },
  { cliente: 'cliente', estado: 'ENTREGADO', haceMin: 2 * DIA, items: [['Espresso', 3], ['Cortado', 2, ['Entera']]] },
  // Listos para probar: el primero ya lo puede salir a entregar Rami, y el código lo ve Clara
  { cliente: 'cliente', estado: 'LISTO', haceMin: 18, envio: BORGES, repartidor: 'repartidor', items: [['Latte', 1, ['Grande', 'Avena', 'Shot extra']], ['Alfajor de maicena', 2]], notas: 'El timbre es el de arriba.' },
  { cliente: 'bruno', estado: 'EN_PREPARACION', haceMin: 9, items: [['Americano', 2, ['Mediano']], ['Medialuna de manteca', 4]] },
  { cliente: 'cliente', estado: 'RECIBIDO', haceMin: 4, envio: HONDURAS, items: [['Capuchino', 1, ['Mediano', 'Descremada']]] },
  { cliente: 'lola', estado: 'RECIBIDO', haceMin: 2, items: [['Flat white', 1, ['Chico', 'Almendras']], ['Granos para llevar', 1]] },
]
