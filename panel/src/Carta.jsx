import { useEffect, useState } from 'react'
import { api, API_URL, formatoPrecio } from './api.js'

export default function Carta() {
  const [categorias, setCategorias] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/api/carta').then((d) => setCategorias(d.categorias)).catch((e) => setError(e.message))
  }, [])

  return (
    <>
      <header className="encabezado">
        <h1 className="titulo">Carta</h1>
        <p className="acento">Lo que ven tus clientes en la app.</p>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {!categorias && !error && <p className="suave">Cargando la carta…</p>}
      {categorias?.map((cat) => (
        <section key={cat.id} className="categoria" aria-labelledby={`cat-${cat.id}`}>
          <h2 id={`cat-${cat.id}`} className="subtitulo">{cat.nombre}</h2>
          <div className="tabla-envoltorio">
            <table className="tabla">
              <thead>
                <tr><th scope="col">Producto</th><th scope="col">Opciones</th><th scope="col" className="num">Precio</th></tr>
              </thead>
              <tbody>
                {cat.productos.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="producto">
                        {p.imagen
                          ? <img src={`${API_URL}${p.imagen}`} alt="" width="48" height="48" />
                          : <span className="producto__inicial" aria-hidden="true">{p.nombre[0]}</span>}
                        <div>
                          <strong>{p.nombre}</strong>
                          <span className="suave">{p.descripcion}</span>
                        </div>
                      </div>
                    </td>
                    <td className="suave">{p.grupos.map((g) => g.nombre).join(' · ') || '—'}</td>
                    <td className="num"><span className="precio">{formatoPrecio(p.precio)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      {categorias && <p className="suave nota">Precios provisorios (PLACEHOLDER).</p>}
    </>
  )
}
