import { useCallback, useEffect, useRef, useState } from 'react'
import { api, formatoPrecio } from './api.js'

const CADA_MS = 5000

const COLUMNAS = [
  { estado: 'RECIBIDO', titulo: 'Por confirmar', vacio: 'No hay pedidos nuevos.' },
  { estado: 'EN_PREPARACION', titulo: 'Preparando', vacio: 'Nada en la barra.' },
  { estado: 'LISTO', titulo: 'Listos', vacio: 'Nada esperando.' },
  { estado: 'EN_CAMINO', titulo: 'En camino', vacio: 'Ningún envío en la calle.' },
]

// Texto del botón principal según el cambio de estado
const ACCIONES = {
  EN_PREPARACION: 'Confirmar',
  LISTO: 'Marcar listo',
  ENTREGADO: 'Entregado',
}

function haceCuanto(iso, ahora) {
  const minutos = Math.max(0, Math.floor((ahora - new Date(iso)) / 60000))
  if (minutos < 1) return 'recién'
  if (minutos < 60) return `hace ${minutos} min`
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

export default function Pedidos({ onPorConfirmar, onError }) {
  const [pedidos, setPedidos] = useState(null)
  const [terminados, setTerminados] = useState([])
  const [repartidores, setRepartidores] = useState([])
  const [ultimas, setUltimas] = useState([])
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(null)
  const [aviso, setAviso] = useState('')
  const [ahora, setAhora] = useState(() => Date.now())
  const vistos = useRef(null)
  const [nuevos, setNuevos] = useState(() => new Set())

  const cargar = useCallback(async () => {
    try {
      const d = await api('/api/local/pedidos')
      setPedidos(d.pedidos)
      setTerminados(d.terminadosHoy)
      setError('')
      setAhora(Date.now())
      // Marca los pedidos que llegaron desde la última vez (la primera carga no cuenta)
      const ids = d.pedidos.map((p) => p.id)
      if (vistos.current) {
        const llegaron = ids.filter((id) => !vistos.current.has(id))
        if (llegaron.length) {
          setNuevos((n) => new Set([...n, ...llegaron]))
          setAviso(llegaron.length === 1 ? `Llegó el pedido #${llegaron[0]}` : `Llegaron ${llegaron.length} pedidos nuevos`)
        }
      }
      vistos.current = new Set(ids)
      onPorConfirmar(d.pedidos.filter((p) => p.estado === 'RECIBIDO').length)
    } catch (e) {
      setError(e.message)
      onError(e)
    }
  }, [onPorConfirmar, onError])

  // Consulta cada 5 segundos (polling) mientras la pestaña está visible
  useEffect(() => {
    let timer
    const tick = async () => {
      if (!document.hidden) await cargar()
      timer = setTimeout(tick, CADA_MS)
    }
    tick()
    // Repartidores y sus calificaciones: una vez por minuto alcanza
    const pedirRepartidores = () =>
      api('/api/local/repartidores')
        .then((d) => { setRepartidores(d.repartidores); setUltimas(d.ultimas) })
        .catch(() => {})
    pedirRepartidores()
    const cadaMinuto = setInterval(() => { if (!document.hidden) pedirRepartidores() }, 60000)
    return () => { clearTimeout(timer); clearInterval(cadaMinuto) }
  }, [cargar])

  useEffect(() => () => onPorConfirmar(0), [onPorConfirmar])

  function reemplazar(pedido) {
    setPedidos((lista) => lista.map((p) => (p.id === pedido.id ? pedido : p)))
  }

  async function cambiarEstado(pedido, estado) {
    if (pedido.estado === 'EN_CAMINO' && !window.confirm(`¿Cerrar el pedido #${pedido.id} sin el código del cliente? Hacelo solo si ${pedido.repartidor?.nombre ?? 'el repartidor'} te confirmó que lo entregó. Queda anotado.`)) return
    const devolver = pedido.medioPago === 'MERCADO_PAGO' ? ' Ya está pagado con Mercado Pago: después devolvé la plata desde tu cuenta de Mercado Pago.' : ''
    if (estado === 'CANCELADO' && !window.confirm(`¿Cancelar el pedido #${pedido.id}? Esto no se puede deshacer.${devolver}`)) return
    setOcupado(pedido.id)
    setNuevos((n) => { const c = new Set(n); c.delete(pedido.id); return c })
    try {
      const d = await api(`/api/local/pedidos/${pedido.id}/estado`, { method: 'PATCH', body: { estado } })
      reemplazar(d.pedido)
      await cargar()
    } catch (e) {
      setAviso('')
      setError(e.message)
      onError(e)
    } finally {
      setOcupado(null)
    }
  }

  async function asignar(pedido, repartidorId) {
    setOcupado(pedido.id)
    try {
      // Si queda lejos de los otros pedidos del repartidor, se avisa antes (se puede asignar igual)
      if (repartidorId) {
        const { aviso } = await api(`/api/local/pedidos/${pedido.id}/aviso-asignacion?repartidorId=${encodeURIComponent(repartidorId)}`)
        if (aviso && !window.confirm(`${aviso}\n\n¿Lo asignás igual?`)) return
      }
      const d = await api(`/api/local/pedidos/${pedido.id}/repartidor`, {
        method: 'PATCH',
        body: { repartidorId: repartidorId ? Number(repartidorId) : null },
      })
      reemplazar(d.pedido)
    } catch (e) {
      setError(e.message)
      onError(e)
    } finally {
      setOcupado(null)
    }
  }

  const entregadosHoy = terminados.filter((p) => p.estado === 'ENTREGADO')
  const vendidoHoy = entregadosHoy.reduce((s, p) => s + p.total, 0)

  return (
    <>
      <header className="encabezado encabezado--fila">
        <div>
          <h1 className="titulo">Pedidos</h1>
          <p className="acento">Se actualiza solo cada 5 segundos.</p>
        </div>
        <dl className="resumen">
          <div><dt>Entregados hoy</dt><dd>{entregadosHoy.length}</dd></div>
          <div><dt>Vendido hoy</dt><dd>{formatoPrecio(vendidoHoy)}</dd></div>
        </dl>
      </header>

      <p className="sr-only" role="status" aria-live="polite">{aviso}</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!pedidos && !error && <p className="suave">Cargando pedidos…</p>}

      {pedidos && (
        <div className="tablero">
          {COLUMNAS.map((col) => {
            const lista = pedidos.filter((p) => p.estado === col.estado)
            return (
              <section key={col.estado} className="columna" aria-labelledby={`col-${col.estado}`}>
                <h2 id={`col-${col.estado}`} className="columna__titulo">
                  {col.titulo} <span className="columna__n">{lista.length}</span>
                </h2>
                {lista.length === 0 && <p className="suave columna__vacio">{col.vacio}</p>}
                {lista.map((p) => (
                  <TarjetaPedido
                    key={p.id}
                    pedido={p}
                    nuevo={nuevos.has(p.id)}
                    ahora={ahora}
                    ocupado={ocupado === p.id}
                    repartidores={repartidores}
                    onEstado={(estado) => cambiarEstado(p, estado)}
                    onAsignar={(id) => asignar(p, id)}
                  />
                ))}
              </section>
            )
          })}
        </div>
      )}

      {repartidores.length > 0 && (
        <section className="repartidores" aria-labelledby="titulo-repartidores">
          <h2 id="titulo-repartidores" className="columna__titulo">Repartidores</h2>
          <ul className="repartidores__lista">
            {repartidores.map((r) => (
              <li key={r.id}>
                <strong>{r.nombre}</strong>
                {r.promedio === null ? (
                  <span className="suave">Sin calificaciones</span>
                ) : (
                  <span>
                    <Estrellas valor={r.promedio} /> {r.promedio.toLocaleString('es-AR')}{' '}
                    <span className="suave">({r.cantidad})</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {ultimas.length > 0 && (
            <details className="terminados">
              <summary>Últimos comentarios ({ultimas.length})</summary>
              <ul>
                {ultimas.map((c) => (
                  <li key={c.id}>
                    <strong>{c.repartidor.nombre}</strong> · pedido #{c.pedidoId} · <Estrellas valor={c.estrellas} />{' '}
                    <span className="suave">“{c.comentario}”</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {terminados.length > 0 && (
        <details className="terminados">
          <summary>Terminados hoy ({terminados.length})</summary>
          <ul>
            {terminados.map((p) => (
              <li key={p.id}>
                <strong>#{p.id}</strong> · {p.cliente.nombre} · {formatoPrecio(p.total)} ·{' '}
                <span className={p.estado === 'CANCELADO' ? 'texto-error' : 'suave'}>
                  {p.estado === 'CANCELADO' ? 'Cancelado' : p.entregadoSinCodigo ? 'Entregado sin código' : 'Entregado'}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

function Estrellas({ valor }) {
  const n = Math.round(valor)
  return <span className="estrellas" role="img" aria-label={`${valor} de 5 estrellas`}>{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>
}

function TarjetaPedido({ pedido, nuevo, ahora, ocupado, repartidores, onEstado, onAsignar }) {
  // Un envío en la calle lo cierra el repartidor con el código: acá es solo la excepción
  const puedeCerrarSinCodigo = pedido.estado === 'EN_CAMINO' && pedido.cambiosPermitidos.includes('ENTREGADO')
  const principal = puedeCerrarSinCodigo ? null : pedido.cambiosPermitidos.find((e) => e !== 'CANCELADO')
  const puedeCancelar = pedido.cambiosPermitidos.includes('CANCELADO')
  const esEnvio = pedido.tipoEntrega === 'ENVIO'
  const puedeAsignar = esEnvio && ['RECIBIDO', 'EN_PREPARACION', 'LISTO'].includes(pedido.estado)
  const faltaRepartidor = esEnvio && principal === 'LISTO' && !pedido.repartidor

  return (
    <article className={`pedido${nuevo ? ' pedido--nuevo' : ''}`} aria-labelledby={`pedido-${pedido.id}`}>
      <header className="pedido__cabeza">
        <h3 id={`pedido-${pedido.id}`} className="pedido__numero">#{pedido.id}</h3>
        {nuevo && <span className="etiqueta-nuevo">Nuevo</span>}
        <span className="suave pedido__hora">{haceCuanto(pedido.creadoEn, ahora)}</span>
      </header>
      <p className="pedido__cliente">
        {pedido.cliente.nombre}
        <span className={`entrega entrega--${esEnvio ? 'envio' : 'retiro'}`}>{esEnvio ? 'Envío' : 'Retira'}</span>
      </p>
      {esEnvio && <p className="suave">{pedido.direccion}</p>}

      <ul className="pedido__items">
        {pedido.items.map((it) => (
          <li key={it.id}>
            <span className="pedido__cant">{it.cantidad}×</span>
            <span>
              {it.producto.nombre}
              {it.opciones.length > 0 && <span className="suave"> · {it.opciones.join(', ')}</span>}
            </span>
          </li>
        ))}
      </ul>
      {pedido.notas && <p className="pedido__notas">“{pedido.notas}”</p>}

      <p className="pedido__total">
        <span>{pedido.medioPago === 'MERCADO_PAGO' ? 'Pagado con Mercado Pago' : pedido.total === 0 ? 'Nada que cobrar' : 'Efectivo'}{pedido.descuento > 0 && ' · con café gratis'}</span>
        <strong>{formatoPrecio(pedido.total)}</strong>
      </p>

      {puedeAsignar && !pedido.repartidor && pedido.sugerencia && (
        <div className="sugerencia" role="group" aria-label="Repartidor sugerido">
          {pedido.sugerencia.repartidorId ? (
            <>
              <p>
                Sugerido: <strong>{pedido.sugerencia.nombre}</strong>
                <span className="suave"> · {pedido.sugerencia.motivo}</span>
              </p>
              <button className="boton boton--chico boton--secundario" disabled={ocupado} onClick={() => onAsignar(pedido.sugerencia.repartidorId)}>
                Asignar a {pedido.sugerencia.nombre.split(' ')[0]}
              </button>
            </>
          ) : (
            <p className="suave">Sin sugerencia: {pedido.sugerencia.motivo}.</p>
          )}
        </div>
      )}
      {puedeAsignar && (
        <label className="campo campo--chico">
          <span className="campo__etiqueta">Repartidor</span>
          <select value={pedido.repartidor?.id ?? ''} disabled={ocupado} onChange={(e) => onAsignar(e.target.value)}>
            <option value="" disabled={pedido.estado === 'LISTO'}>Sin asignar</option>
            {repartidores.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </select>
        </label>
      )}
      {pedido.estado === 'EN_CAMINO' && pedido.repartidor && (
        <p className="suave">Lo lleva {pedido.repartidor.nombre}{pedido.parada ? ` · parada ${pedido.parada}` : ''}.</p>
      )}
      {esEnvio && pedido.estado === 'LISTO' && (
        <p className="suave">Esperando que {pedido.repartidor?.nombre ?? 'el repartidor'} lo retire.</p>
      )}

      {puedeCerrarSinCodigo && (
        <button className="boton-quieto" disabled={ocupado} onClick={() => onEstado('ENTREGADO')}>
          {ocupado ? 'Un momento…' : 'Entregado sin código'}
        </button>
      )}

      {(principal || puedeCancelar) && (
        <div className="pedido__acciones">
          {principal && (
            <button className="boton boton--chico" disabled={ocupado || faltaRepartidor} onClick={() => onEstado(principal)}>
              {ocupado ? 'Un momento…' : ACCIONES[principal]}
            </button>
          )}
          {puedeCancelar && (
            <button className="boton-quieto" disabled={ocupado} onClick={() => onEstado('CANCELADO')}>
              Cancelar
            </button>
          )}
        </div>
      )}
      {faltaRepartidor && <p className="suave pedido__ayuda">Asigná un repartidor para marcarlo listo.</p>}
    </article>
  )
}
