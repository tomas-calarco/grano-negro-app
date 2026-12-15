import { NEGOCIO } from './config.js'

// Distancia en km entre dos puntos {lat, lng} (fórmula de haversine)
export function distanciaKm(a, b) {
  const rad = (g) => (g * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

const aLatLng = ([lng, lat]) => ({ lat, lng })

export function destinoDe(pedido) {
  return pedido.lat != null && pedido.lng != null ? { lat: pedido.lat, lng: pedido.lng } : NEGOCIO.destinoPorDefecto
}

const minutosEsperando = (pedido) => (Date.now() - new Date(pedido.creadoEn).getTime()) / 60000

// ---------- Orden de las paradas ----------

// Primero los que ya esperan demasiado (del más viejo al más nuevo).
// El resto, siempre el más cercano al último punto, así las casas quedan de paso.
export function ordenarParadas(pedidos) {
  const urgentes = pedidos
    .filter((p) => minutosEsperando(p) > NEGOCIO.esperaMaximaMin)
    .sort((a, b) => new Date(a.creadoEn) - new Date(b.creadoEn))
  const resto = pedidos.filter((p) => !urgentes.includes(p))
  const orden = [...urgentes]
  let actual = orden.length ? destinoDe(orden[orden.length - 1]) : NEGOCIO.local
  while (resto.length) {
    let mejor = 0
    for (let i = 1; i < resto.length; i++) {
      if (distanciaKm(actual, destinoDe(resto[i])) < distanciaKm(actual, destinoDe(resto[mejor]))) mejor = i
    }
    const [siguiente] = resto.splice(mejor, 1)
    orden.push(siguiente)
    actual = destinoDe(siguiente)
  }
  return orden
}

// ---------- Recorrido ----------

function largoKm(puntos) {
  let total = 0
  for (let i = 1; i < puntos.length; i++) total += distanciaKm(aLatLng(puntos[i - 1]), aLatLng(puntos[i]))
  return total
}

function lineaRecta(desde, hasta, pasos = 16) {
  return Array.from({ length: pasos + 1 }, (_, i) => [
    desde.lng + ((hasta.lng - desde.lng) * i) / pasos,
    desde.lat + ((hasta.lat - desde.lat) * i) / pasos,
  ])
}

// En qué fracción del recorrido (0 a 1, por distancia) queda cada parada.
// Busca en orden el punto del recorrido más cercano a cada destino.
function fraccionesDeParadas(puntos, destinos) {
  const acumulado = [0]
  for (let i = 1; i < puntos.length; i++) acumulado.push(acumulado[i - 1] + distanciaKm(aLatLng(puntos[i - 1]), aLatLng(puntos[i])))
  const total = acumulado[acumulado.length - 1] || 1
  let desde = 0
  return destinos.map((d, n) => {
    if (n === destinos.length - 1) return 1
    let mejor = desde
    for (let i = desde; i < puntos.length; i++) {
      if (distanciaKm(d, aLatLng(puntos[i])) < distanciaKm(d, aLatLng(puntos[mejor]))) mejor = i
    }
    desde = mejor
    return acumulado[mejor] / total
  })
}

// Un solo recorrido del local por todos los destinos, en orden.
// Devuelve { puntos, duracionSeg, cortes: [{ fraccion, segundos }] por parada }.
export async function calcularRecorrido(destinos) {
  const local = NEGOCIO.local
  if (NEGOCIO.rutasPorCalle) {
    try {
      const coords = [local, ...destinos].map((p) => `${p.lng},${p.lat}`).join(';')
      const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`
      const res = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'grano-negro-demo' } })
      if (res.ok) {
        const ruta = (await res.json()).routes?.[0]
        const puntos = ruta?.geometry?.coordinates
        if (Array.isArray(puntos) && puntos.length >= 2 && ruta.legs?.length === destinos.length) {
          const fracciones = fraccionesDeParadas(puntos, destinos)
          let segundos = 0
          const cortes = ruta.legs.map((tramo, i) => {
            segundos += tramo.duration
            return { fraccion: fracciones[i], segundos: Math.round(segundos) }
          })
          return { puntos, duracionSeg: Math.round(ruta.duration), cortes }
        }
      }
    } catch {
      // Si OSRM no responde, seguimos con líneas rectas
    }
  }
  // Líneas rectas entre paradas; se suma un 40 % por las vueltas de las calles
  const puntos = []
  const largos = []
  let anterior = local
  for (const d of destinos) {
    const tramo = lineaRecta(anterior, d)
    puntos.push(...(puntos.length ? tramo.slice(1) : tramo))
    largos.push(distanciaKm(anterior, d))
    anterior = d
  }
  const total = largos.reduce((a, b) => a + b, 0) || 1
  const seg = (km) => Math.round(((km * 1.4) / NEGOCIO.kmhPromedio) * 3600)
  let acumulado = 0
  const cortes = largos.map((km) => {
    acumulado += km
    return { fraccion: acumulado / total, segundos: seg(acumulado) }
  })
  return { puntos, duracionSeg: seg(total), cortes }
}

// ---------- Seguimiento ----------

// viaje.pedidos tiene que traer { id, estado } de cada pedido del viaje
const entregado = (viaje, pedidoId) => viaje.pedidos?.find((p) => p.id === pedidoId)?.estado === 'ENTREGADO'

// Hasta dónde puede llegar la moto: la primera casa que todavía no se entregó.
// En la simulación la moto frena ahí hasta que el repartidor toca "Entregado".
export function topeDe(viaje) {
  return viaje.paradas.find((p) => !entregado(viaje, p.pedidoId))?.fraccion ?? 1
}

// Avance de la moto (0 a 1). Sin simulación queda en el local: no hay GPS en la demo.
export function progresoDe(viaje) {
  if (!viaje.simInicio) return 0
  const porTiempo = (Date.now() - new Date(viaje.simInicio).getTime()) / (NEGOCIO.duracionSimulacionSeg * 1000)
  return Math.min(topeDe(viaje), Math.max(0, porTiempo))
}

// Al entregar una parada donde la moto estaba esperando, la simulación sigue desde esa casa
// (se corre el inicio para atrás lo que estuvo parada). Devuelve el nuevo simInicio o null.
export function reanudarSimulacion(viaje, pedidoId) {
  if (!viaje.simInicio) return null
  const parada = viaje.paradas.find((p) => p.pedidoId === pedidoId)
  if (!parada || parada.fraccion !== topeDe(viaje)) return null
  const dur = NEGOCIO.duracionSimulacionSeg * 1000
  const porTiempo = (Date.now() - new Date(viaje.simInicio).getTime()) / dur
  if (porTiempo <= parada.fraccion) return null
  return new Date(Date.now() - parada.fraccion * dur)
}

// Punto [lng, lat] a una fracción (0 a 1) del recorrido, medido por distancia
function puntoEn(puntos, fraccion) {
  let falta = largoKm(puntos) * fraccion
  for (let i = 1; i < puntos.length; i++) {
    const km = distanciaKm(aLatLng(puntos[i - 1]), aLatLng(puntos[i]))
    if (falta <= km) {
      const t = km ? falta / km : 0
      return puntos[i - 1].map((v, eje) => v + (puntos[i][eje] - v) * t)
    }
    falta -= km
  }
  return puntos[puntos.length - 1]
}

// ¿La moto está en la casa de este pedido? La posición la calcula el servidor: no se usa ninguna que mande la app.
// Alcanza con estar cerca del pin, o en la parada del recorrido (si el pin quedó lejos de la calle).
export function llegoA(viaje, pedido) {
  const parada = viaje.paradas.find((p) => p.pedidoId === pedido.id)
  if (!parada || !viaje.simInicio) return false
  const progreso = progresoDe(viaje)
  if (progreso >= parada.fraccion) return true
  return distanciaKm(aLatLng(puntoEn(viaje.ruta, progreso)), destinoDe(pedido)) * 1000 <= NEGOCIO.metrosParaEntregar
}

const CINCO_MIN = 5 * 60 * 1000

// Rango de llegada a una parada, redondeado a 5 minutos. Nunca es exacto, por eso es un rango.
// Cuenta el recorrido real que falta (no el de la demo) y las entregas anteriores.
function rangoLlegada(viaje, indice) {
  const paradas = viaje.paradas
  const parada = paradas[indice]
  const progreso = progresoDe(viaje)
  const ahora = Date.now()
  const porEntrega = NEGOCIO.minutosPorEntrega * 60 * 1000
  let base
  if (viaje.simInicio) {
    const pendientesAntes = paradas.slice(0, indice).filter((p) => !entregado(viaje, p.pedidoId)).length
    base = ahora + Math.max(0, parada.segundos - progreso * viaje.duracionSeg) * 1000 + pendientesAntes * porEntrega
  } else {
    base = Math.max(ahora, new Date(viaje.salioEn).getTime() + parada.segundos * 1000 + indice * porEntrega)
  }
  const desde = Math.round(base / CINCO_MIN) * CINCO_MIN
  const hasta = Math.ceil((base + NEGOCIO.margenLlegadaMin * 60 * 1000) / CINCO_MIN) * CINCO_MIN
  return { desde: new Date(desde).toISOString(), hasta: new Date(hasta).toISOString() }
}

// Parte del recorrido entre dos fracciones (para el cliente: solo el tramo hasta su casa)
function tramoDe(puntos, f0, f1) {
  const acumulado = [0]
  for (let i = 1; i < puntos.length; i++) acumulado.push(acumulado[i - 1] + distanciaKm(aLatLng(puntos[i - 1]), aLatLng(puntos[i])))
  const total = acumulado[acumulado.length - 1] || 1
  const dentro = puntos.filter((_, i) => acumulado[i] / total >= f0 && acumulado[i] / total <= f1)
  return dentro.length >= 2 ? dentro : null
}

const base = (viaje) => ({
  local: [NEGOCIO.local.lng, NEGOCIO.local.lat],
  simInicio: viaje?.simInicio ?? null,
  // Dónde frena la moto (la primera casa sin entregar)
  tope: viaje ? topeDe(viaje) : 1,
  duracionSimulacionSeg: NEGOCIO.duracionSimulacionSeg,
  ahora: new Date().toISOString(),
})

// Lo que ve el cliente: su casa, su número de parada y la moto solo cuando la próxima parada es la suya.
// No ve las direcciones de los otros clientes: solo recibe el tramo de la parada anterior a su casa.
export function seguimientoCliente(pedido, viaje) {
  if (pedido.tipoEntrega !== 'ENVIO') return null
  const destino = destinoDe(pedido)
  const sinViaje = { ...base(null), destino: [destino.lng, destino.lat], parada: null, totalParadas: null, ruta: null, tramo: [0, 1], llegada: null }
  if (!viaje) return sinViaje
  const indice = viaje.paradas.findIndex((p) => p.pedidoId === pedido.id)
  if (indice < 0) return sinViaje
  const f0 = indice === 0 ? 0 : viaje.paradas[indice - 1].fraccion
  const f1 = viaje.paradas[indice].fraccion
  return {
    ...base(viaje),
    destino: [destino.lng, destino.lat],
    parada: indice + 1,
    totalParadas: viaje.paradas.length,
    // El tramo arranca en la casa del cliente anterior: se manda recién cuando la moto ya está por salir de ahí
    ruta: indice === 0 || entregado(viaje, viaje.paradas[indice - 1].pedidoId) ? tramoDe(viaje.ruta, f0, f1) : null,
    tramo: [f0, f1],
    llegada: pedido.estado === 'EN_CAMINO' ? rangoLlegada(viaje, indice) : null,
  }
}

// Lo que ve el repartidor: el recorrido completo con todas las paradas
export function seguimientoRepartidor(viaje, pedidos) {
  return {
    ...base(viaje),
    id: viaje.id,
    ruta: viaje.ruta,
    tramo: [0, 1],
    metrosParaEntregar: NEGOCIO.metrosParaEntregar,
    paradas: viaje.paradas.map((p, i) => {
      const pedido = pedidos.find((x) => x.id === p.pedidoId)
      const d = pedido ? destinoDe(pedido) : NEGOCIO.destinoPorDefecto
      return {
        pedidoId: p.pedidoId,
        numero: i + 1,
        punto: [d.lng, d.lat],
        fraccion: p.fraccion,
        entregado: pedido?.estado === 'ENTREGADO',
        llegada: pedido?.estado === 'EN_CAMINO' ? rangoLlegada(viaje, i) : null,
      }
    }),
  }
}

// ---------- Sugerencia de repartidor para el local ----------

// Si el pedido queda lejos de los otros que el repartidor tiene para salir, avisa cuánto se alarga el viaje.
// Se permite asignarlo igual: decide el local.
export function avisoLejania(pedido, nombre, suyos) {
  if (!suyos.length) return null
  const destino = destinoDe(pedido)
  const km = Math.min(...suyos.map((p) => distanciaKm(destino, destinoDe(p))))
  if (km <= NEGOCIO.radioZonaKm) return null
  // Ir hasta esa casa y volver hacia las otras, más el tiempo de la entrega
  const minutos = Math.round(((km * 2 * 1.4) / NEGOCIO.kmhPromedio) * 60 + NEGOCIO.minutosPorEntrega)
  const kmTexto = km.toLocaleString('es-AR', { maximumFractionDigits: 1 })
  return `Queda a ${kmTexto} km de las otras paradas de ${nombre}: el viaje se alargaría unos ${minutos} minutos.`
}

// pendientes: pedidos con envío asignados que todavía no salieron (en preparación o listos)
export function sugerirRepartidor(pedido, repartidores, pendientes, enCamino) {
  if (pedido.tipoEntrega !== 'ENVIO' || pedido.repartidorId || !repartidores.length) return null
  const destino = destinoDe(pedido)
  const datos = repartidores.map((r) => {
    const suyos = pendientes.filter((p) => p.repartidorId === r.id)
    return {
      r,
      suyos,
      enViaje: enCamino.some((p) => p.repartidorId === r.id),
      cerca: suyos.some((p) => distanciaKm(destino, destinoDe(p)) <= NEGOCIO.radioZonaKm),
      atrasado: suyos.some((p) => minutosEsperando(p) > NEGOCIO.esperaMaximaMin),
    }
  })
  const conLugar = datos.filter((d) => d.suyos.length < NEGOCIO.maxPedidosPorViaje)
  const mismaZona = conLugar.find((d) => d.cerca && !d.atrasado)
  if (mismaZona) return { repartidorId: mismaZona.r.id, nombre: mismaZona.r.nombre, motivo: 'va para la misma zona' }
  if (!conLugar.length) return { repartidorId: null, nombre: null, motivo: 'todos tienen la próxima salida completa' }
  const candidatos = conLugar.sort(
    (a, b) => a.suyos.length - b.suyos.length || Number(a.enViaje) - Number(b.enViaje),
  )
  const elegido = candidatos[0]
  const motivo =
    elegido.suyos.length === 0 && !elegido.enViaje
      ? 'está libre'
      : elegido.enViaje && elegido.suyos.length === 0
        ? 'lo lleva cuando vuelva del viaje'
        : 'es el que tiene menos pedidos'
  return { repartidorId: elegido.r.id, nombre: elegido.r.nombre, motivo }
}
