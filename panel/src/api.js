export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

const CLAVE_TOKEN = 'gn-panel-token'

export const sesion = {
  token: () => localStorage.getItem(CLAVE_TOKEN),
  guardar: (token) => localStorage.setItem(CLAVE_TOKEN, token),
  borrar: () => localStorage.removeItem(CLAVE_TOKEN),
}

// Llama a la API y devuelve el JSON, o tira un Error con el mensaje del servidor
export async function api(ruta, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = sesion.token()
  if (token) headers.Authorization = `Bearer ${token}`
  let res
  try {
    res = await fetch(`${API_URL}${ruta}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error('No pudimos conectar con el servidor. Revisá tu conexión.')
  }
  const datos = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new Error(datos.error ?? 'Algo salió mal. Probá de nuevo.')
    error.status = res.status
    throw error
  }
  return datos
}

export const formatoPrecio = (n) => `$ ${n.toLocaleString('es-AR')}`
