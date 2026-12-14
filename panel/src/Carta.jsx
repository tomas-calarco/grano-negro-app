import { useCallback, useEffect, useState } from 'react'
import { api, API_URL, formatoPrecio } from './api.js'

// Carta editable: precio, disponible/agotado, nombre, descripción y productos nuevos.
// Todo se valida de nuevo en el servidor.
export default function Carta({ onError }) {
  const [categorias, setCategorias] = useState(null)
  const [grupos, setGrupos] = useState([])
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [editando, setEditando] = useState(null)
  const [creando, setCreando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const d = await api('/api/local/carta')
      setCategorias(d.categorias)
      setGrupos(d.grupos)
      setError('')
    } catch (e) {
      setError(e.message)
      onError(e)
    }
  }, [onError])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function guardar(id, cambios, mensaje) {
    try {
      await api(`/api/local/productos/${id}`, { method: 'PATCH', body: cambios })
      await cargar()
      setAviso(mensaje)
      return true
    } catch (e) {
      onError(e)
      throw e
    }
  }

  async function crear(datos) {
    try {
      await api('/api/local/productos', { method: 'POST', body: datos })
      await cargar()
      setAviso(`Agregaste ${datos.nombre} a la carta.`)
      setCreando(false)
    } catch (e) {
      onError(e)
      throw e
    }
  }

  return (
    <>
      <header className="encabezado encabezado--fila">
        <div>
          <h1 className="titulo">Carta</h1>
          <p className="acento">Lo que ven tus clientes en la app.</p>
        </div>
        {categorias && !creando && (
          <button className="boton" onClick={() => { setCreando(true); setEditando(null) }}>Agregar producto</button>
        )}
      </header>

      <p className="aviso" role="status" aria-live="polite">{aviso}</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!categorias && !error && <p className="suave">Cargando la carta…</p>}

      {creando && (
        <section className="tarjeta-form" aria-labelledby="nuevo-titulo">
          <h2 id="nuevo-titulo" className="subtitulo">Producto nuevo</h2>
          <FormProducto
            categorias={categorias}
            grupos={grupos}
            inicial={{ nombre: '', descripcion: '', precio: '', categoriaId: categorias[0]?.id ?? '', grupos: [] }}
            textoBoton="Agregar a la carta"
            onGuardar={crear}
            onCancelar={() => setCreando(false)}
          />
        </section>
      )}

      {categorias?.map((cat) => (
        <section key={cat.id} className="categoria" aria-labelledby={`cat-${cat.id}`}>
          <h2 id={`cat-${cat.id}`} className="subtitulo">{cat.nombre}</h2>
          <ul className="lista-carta">
            {cat.productos.map((p) =>
              editando === p.id ? (
                <li key={p.id} className="lista-carta__fila lista-carta__fila--edicion">
                  <FormProducto
                    categorias={categorias}
                    grupos={grupos}
                    inicial={{
                      nombre: p.nombre,
                      descripcion: p.descripcion,
                      precio: String(p.precio),
                      categoriaId: p.categoriaId,
                      grupos: p.grupos.map((g) => g.id),
                    }}
                    textoBoton="Guardar cambios"
                    onGuardar={async (datos) => {
                      await guardar(p.id, datos, `Guardaste ${datos.nombre}.`)
                      setEditando(null)
                    }}
                    onCancelar={() => setEditando(null)}
                  />
                </li>
              ) : (
                <FilaProducto
                  key={p.id}
                  producto={p}
                  onEditar={() => { setEditando(p.id); setCreando(false) }}
                  onPrecio={(precio) => guardar(p.id, { precio }, `Nuevo precio de ${p.nombre}: ${formatoPrecio(precio)}.`)}
                  onDisponible={(disponible) =>
                    guardar(p.id, { disponible }, disponible ? `${p.nombre} vuelve a estar disponible.` : `${p.nombre} quedó agotado.`)}
                />
              ),
            )}
          </ul>
        </section>
      ))}
      {categorias && <p className="suave nota">Precios provisorios (PLACEHOLDER).</p>}
    </>
  )
}

function FilaProducto({ producto, onEditar, onPrecio, onDisponible }) {
  const [precio, setPrecio] = useState(String(producto.precio))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const cambio = precio !== String(producto.precio)

  async function guardarPrecio(e) {
    e.preventDefault()
    const n = Number(precio)
    if (!Number.isInteger(n) || n < 1) {
      setError('Poné un número entero, sin centavos.')
      return
    }
    setError('')
    setGuardando(true)
    try {
      await onPrecio(n)
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  async function alternar() {
    setGuardando(true)
    try {
      await onDisponible(!producto.disponible)
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  const idPrecio = `precio-${producto.id}`
  return (
    <li className={`lista-carta__fila${producto.disponible ? '' : ' lista-carta__fila--agotado'}`}>
      <div className="producto">
        {producto.imagen
          ? <img src={`${API_URL}${producto.imagen}`} alt="" width="48" height="48" />
          : <span className="producto__inicial" aria-hidden="true">{producto.nombre[0]}</span>}
        <div>
          <strong>{producto.nombre}</strong>
          <span className="suave">{producto.descripcion}</span>
          {producto.grupos.length > 0 && <span className="suave">Opciones: {producto.grupos.map((g) => g.nombre).join(' · ')}</span>}
        </div>
      </div>

      <form className="precio-form" onSubmit={guardarPrecio}>
        <label htmlFor={idPrecio} className="campo__etiqueta">Precio</label>
        <div className="precio-form__fila">
          <span aria-hidden="true">$</span>
          <input
            id={idPrecio}
            inputMode="numeric"
            value={precio}
            onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ''))}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${idPrecio}-error` : undefined}
          />
          {cambio && <button className="boton boton--chico" disabled={guardando}>Guardar</button>}
        </div>
        {error && <p id={`${idPrecio}-error`} className="error">{error}</p>}
      </form>

      <div className="lista-carta__acciones">
        <label className="interruptor">
          <input type="checkbox" role="switch" checked={producto.disponible} onChange={alternar} disabled={guardando} />
          <span>{producto.disponible ? 'Disponible' : 'Agotado'}</span>
        </label>
        <button className="boton-quieto" onClick={onEditar}>Editar</button>
      </div>
    </li>
  )
}

function FormProducto({ categorias, grupos, inicial, textoBoton, onGuardar, onCancelar }) {
  const [datos, setDatos] = useState(inicial)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }))

  function alternarGrupo(id) {
    setDatos((d) => ({ ...d, grupos: d.grupos.includes(id) ? d.grupos.filter((g) => g !== id) : [...d.grupos, id] }))
  }

  async function enviar(e) {
    e.preventDefault()
    setError('')
    if (datos.nombre.trim().length < 2) return setError('Escribí el nombre.')
    if (!/^\d+$/.test(String(datos.precio)) || Number(datos.precio) < 1) return setError('Poné el precio en números enteros, sin centavos.')
    setGuardando(true)
    try {
      await onGuardar({
        nombre: datos.nombre.trim(),
        descripcion: datos.descripcion.trim(),
        precio: Number(datos.precio),
        categoriaId: Number(datos.categoriaId),
        grupos: datos.grupos,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form className="form-producto" onSubmit={enviar} noValidate>
      <label className="campo">
        <span className="campo__etiqueta">Nombre</span>
        <input value={datos.nombre} onChange={cambiar('nombre')} maxLength={60} required />
      </label>
      <label className="campo">
        <span className="campo__etiqueta">Descripción</span>
        <input value={datos.descripcion} onChange={cambiar('descripcion')} maxLength={160} />
      </label>
      <div className="form-producto__fila">
        <label className="campo">
          <span className="campo__etiqueta">Precio ($)</span>
          <input inputMode="numeric" value={datos.precio} onChange={(e) => setDatos((d) => ({ ...d, precio: e.target.value.replace(/\D/g, '') }))} required />
        </label>
        <label className="campo">
          <span className="campo__etiqueta">Categoría</span>
          <select value={datos.categoriaId} onChange={cambiar('categoriaId')}>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="form-producto__grupos">
        <legend className="campo__etiqueta">Opciones que se pueden elegir</legend>
        {grupos.map((g) => (
          <label key={g.id} className="casilla">
            <input type="checkbox" checked={datos.grupos.includes(g.id)} onChange={() => alternarGrupo(g.id)} />
            <span>{g.nombre}</span>
          </label>
        ))}
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-producto__acciones">
        <button className="boton" disabled={guardando}>{guardando ? 'Un momento…' : textoBoton}</button>
        <button type="button" className="boton-quieto" onClick={onCancelar}>Cancelar</button>
      </div>
    </form>
  )
}
