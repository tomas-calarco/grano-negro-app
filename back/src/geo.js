import { NEGOCIO } from './config.js'
import { distanciaKm } from './seguimiento.js'

// Buscador de direcciones con Photon (photon.komoot.io, datos de OpenStreetMap).
// Solo lo consulta el servidor: con caché y sin pasarle datos del cliente más que el texto o el punto.
const PHOTON = 'https://photon.komoot.io'
const cache = new Map()
const MAX_CACHE = 500

async function consultar(url) {
  if (cache.has(url)) return cache.get(url)
  const res = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'grano-negro-demo' } })
  if (!res.ok) throw new Error(`Photon respondió ${res.status}`)
  const datos = await res.json()
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value)
  cache.set(url, datos)
  return datos
}

// "Honduras 4800, Palermo"
function textoDe(p) {
  const calle = p.street ? `${p.street}${p.housenumber ? ` ${p.housenumber}` : ''}` : p.name
  const barrio = p.district || p.locality || p.city
  return [calle, barrio].filter(Boolean).join(', ')
}

function aResultado(f) {
  const [lng, lat] = f.geometry.coordinates
  return { texto: textoDe(f.properties), lat, lng, conNumero: Boolean(f.properties.housenumber) }
}

const dentroDelRadio = (r) => distanciaKm(NEGOCIO.local, r) <= NEGOCIO.radioEnvioKm

// Hasta 5 direcciones cerca del local que coinciden con lo escrito
export async function buscarDirecciones(texto) {
  const { lat, lng } = NEGOCIO.local
  // Caja de unos 6 km alrededor del local, para no sugerir direcciones de otras ciudades
  const d = 0.06
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',')
  const url = `${PHOTON}/api/?q=${encodeURIComponent(texto)}&lat=${lat}&lon=${lng}&limit=8&bbox=${bbox}`
  const datos = await consultar(url)
  const vistos = new Set()
  return (datos.features ?? [])
    .map(aResultado)
    .filter((r) => r.texto && dentroDelRadio(r) && !vistos.has(r.texto) && vistos.add(r.texto))
    .slice(0, 5)
}

// La dirección de un punto del mapa (o null si Photon no encuentra nada)
export async function direccionDe(lat, lng) {
  const url = `${PHOTON}/reverse?lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&limit=1`
  const datos = await consultar(url)
  const f = datos.features?.[0]
  return f ? aResultado(f) : null
}
