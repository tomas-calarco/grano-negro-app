import { useCallback, useEffect, useState } from 'react'
import { api, sesion } from './api.js'
import Login from './Login.jsx'
import Pedidos from './Pedidos.jsx'
import Carta from './Carta.jsx'

const SECCIONES = [
  { id: 'pedidos', texto: 'Pedidos' },
  { id: 'carta', texto: 'Carta' },
]

const seccionDelHash = () => (window.location.hash === '#carta' ? 'carta' : 'pedidos')

export default function App() {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(Boolean(sesion.token()))
  const [seccion, setSeccion] = useState(seccionDelHash)
  const [activos, setActivos] = useState(0)

  // Si hay un token guardado, el servidor confirma quién es (y su rol)
  useEffect(() => {
    if (!sesion.token()) return
    api('/api/auth/yo')
      .then(({ usuario }) => {
        if (usuario.rol === 'LOCAL') setUsuario(usuario)
        else sesion.borrar()
      })
      .catch(() => sesion.borrar())
      .finally(() => setCargando(false))
  }, [])

  useEffect(() => {
    const alCambiar = () => setSeccion(seccionDelHash())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  // La pestaña del navegador muestra cuántos pedidos esperan confirmación
  useEffect(() => {
    document.title = activos > 0 ? `(${activos}) Panel · Grano Negro` : 'Panel · Grano Negro'
  }, [activos])

  function salir() {
    sesion.borrar()
    setUsuario(null)
  }

  // Si el servidor dice que la sesión venció, se vuelve al login.
  // useCallback: la función es siempre la misma, así la consulta cada 5 s no se reinicia.
  const alVencer = useCallback((error) => {
    if (error?.status === 401) {
      sesion.borrar()
      setUsuario(null)
    }
  }, [])

  if (cargando) return <p className="cargando">Un momento…</p>
  if (!usuario) return <Login onEntrar={setUsuario} />

  return (
    <div className="panel">
      <aside className="lateral">
        <p className="marca">Grano Negro</p>
        <p className="lateral__rol">Panel del local</p>
        <nav aria-label="Secciones del panel">
          <ul>
            {SECCIONES.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} aria-current={seccion === s.id ? 'page' : undefined}>
                  {s.texto}
                  {s.id === 'pedidos' && activos > 0 && (
                    <span className="contador" aria-label={`${activos} por confirmar`}>{activos}</span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button className="boton boton--secundario lateral__salir" onClick={salir}>Salir</button>
      </aside>
      <main className="contenido">
        {seccion === 'pedidos'
          ? <Pedidos onPorConfirmar={setActivos} onError={alVencer} />
          : <Carta onError={alVencer} />}
      </main>
    </div>
  )
}
