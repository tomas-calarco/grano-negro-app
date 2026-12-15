import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '../db.js'
import { NEGOCIO } from '../config.js'
import { nuevoCodigo } from '../codigo-entrega.js'
import { CARTA, CLIENTES_DE_RELLENO, CUENTAS_DEMO, GRUPOS, PASSWORD_DEMO, PEDIDOS_DEMO } from './datos.js'

const hace = (minutos) => new Date(Date.now() - minutos * 60 * 1000)

// Deja la demo como nueva: borra pedidos, viajes, calificaciones y cambios en la carta, y vuelve a cargar el ejemplo.
// - Todo en una transacción: si algo falla, queda como estaba.
// - Las cuentas demo conservan su número, así quien tenía la sesión abierta no la pierde.
// - Los números de pedido siguen de largo (no vuelven a 1): Mercado Pago no admite repetirlos.
export async function reiniciarDemo() {
  const hashDemo = await bcrypt.hash(PASSWORD_DEMO, 10)
  // Los clientes de relleno no pueden entrar: su contraseña es al azar y no se guarda en ningún lado
  const hashRelleno = await bcrypt.hash(randomBytes(32).toString('hex'), 10)

  return prisma.$transaction(
    async (tx) => {
      // Dos reinicios a la vez no se pisan: el segundo espera
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(741852)`

      await tx.pedido.deleteMany() // también borra sus ítems y calificaciones
      await tx.viaje.deleteMany()
      await tx.dispositivo.deleteMany()
      await tx.producto.deleteMany()
      await tx.categoria.deleteMany()
      await tx.grupoOpciones.deleteMany() // también borra sus opciones

      const cuentas = [
        ...CUENTAS_DEMO.map((c) => ({ ...c, passwordHash: hashDemo })),
        ...CLIENTES_DE_RELLENO.map((c) => ({ ...c, rol: 'CLIENTE', passwordHash: hashRelleno })),
      ]
      await tx.usuario.deleteMany({ where: { email: { notIn: cuentas.map((c) => c.email) } } })
      const usuarios = {}
      for (const { email, ...datos } of cuentas) {
        const u = await tx.usuario.upsert({ where: { email }, create: { email, ...datos }, update: datos })
        usuarios[email.split('@')[0]] = u.id
      }

      const grupoIds = {}
      for (const { opciones, ...g } of GRUPOS) {
        const grupo = await tx.grupoOpciones.create({
          data: { ...g, opciones: { create: opciones.map(([nombre, recargo]) => ({ nombre, recargo })) } },
        })
        grupoIds[g.nombre] = grupo.id
      }

      const productos = {}
      for (const [i, cat] of CARTA.entries()) {
        const sumaSello = cat.sumaSello ?? false
        const { id: categoriaId } = await tx.categoria.create({ data: { nombre: cat.categoria, orden: i, sumaSello } })
        for (const [orden, { grupos = [], ...p }] of cat.productos.entries()) {
          const { id } = await tx.producto.create({
            data: { ...p, orden, categoriaId, grupos: { connect: grupos.map((n) => ({ id: grupoIds[n] })) } },
          })
          productos[p.nombre] = { id, precio: p.precio, sumaSello }
        }
      }

      const recargos = new Map(GRUPOS.flatMap((g) => g.opciones))
      for (const p of PEDIDOS_DEMO) {
        const items = p.items.map(([nombre, cantidad, opciones = []]) => ({
          productoId: productos[nombre].id,
          cantidad,
          precioUnitario: productos[nombre].precio + opciones.reduce((s, o) => s + recargos.get(o), 0),
          opciones,
          sumaSello: productos[nombre].sumaSello,
        }))
        const esEnvio = Boolean(p.envio)
        const costoEnvio = esEnvio ? NEGOCIO.costoEnvio : 0
        const repartidorId = p.repartidor ? usuarios[p.repartidor] : null
        await tx.pedido.create({
          data: {
            clienteId: usuarios[p.cliente],
            repartidorId,
            estado: p.estado,
            tipoEntrega: esEnvio ? 'ENVIO' : 'RETIRO',
            ...p.envio,
            codigoEntrega: esEnvio ? nuevoCodigo() : null,
            notas: p.notas ?? null,
            costoEnvio,
            total: items.reduce((s, i) => s + i.precioUnitario * i.cantidad, 0) + costoEnvio,
            creadoEn: hace(p.haceMin),
            actualizadoEn: hace(Math.max(0, p.haceMin - 30)),
            items: { create: items },
            ...(p.calificacion && { calificacion: { create: { ...p.calificacion, repartidorId, creadoEn: hace(p.haceMin - 40) } } }),
          },
        })
      }
      return { productos: Object.keys(productos).length, pedidos: PEDIDOS_DEMO.length }
    },
    { timeout: 45000, maxWait: 10000 },
  )
}
