import { useEffect, useState } from 'react'
import { api, sesion } from './api.js'
import Login from './Login.jsx'
import Carta from './Carta.jsx'

export default function App() {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(Boolean(sesion.token()))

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

  function salir() {
    sesion.borrar()
    setUsuario(null)
  }

  if (cargando) return <p className="cargando">Un momento…</p>
  if (!usuario) return <Login onEntrar={setUsuario} />

  return (
    <div className="panel">
      <aside className="lateral">
        <p className="marca">Grano Negro</p>
        <p className="lateral__rol">Panel del local</p>
        <nav aria-label="Secciones del panel">
          <ul>
            <li><a href="#carta" aria-current="page">Carta</a></li>
            <li><span className="proximamente">Pedidos <small>(próximamente)</small></span></li>
          </ul>
        </nav>
        <button className="boton boton--secundario lateral__salir" onClick={salir}>Salir</button>
      </aside>
      <main id="carta" className="contenido">
        <Carta />
      </main>
    </div>
  )
}
