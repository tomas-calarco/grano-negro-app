import { useState } from 'react'
import { api, sesion } from './api.js'

export default function Login({ onEntrar }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const { token, usuario } = await api('/api/auth/login', { method: 'POST', body: { email, password } })
      if (usuario.rol !== 'LOCAL') {
        setError('Esta cuenta no es del local. Los clientes y repartidores entran desde la app.')
        return
      }
      sesion.guardar(token)
      onEntrar(usuario)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="login">
      <h1 className="login__titulo">Grano Negro</h1>
      <p className="acento">Panel del local</p>
      <form className="login__form" onSubmit={entrar} noValidate>
        <label className="campo">
          <span className="campo__etiqueta">Email</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} required />
        </label>
        <label className="campo">
          <span className="campo__etiqueta">Contraseña</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} required />
        </label>
        {error && <p id="login-error" className="error" role="alert">{error}</p>}
        <button className="boton" type="submit" disabled={enviando}>{enviando ? 'Un momento…' : 'Entrar'}</button>
      </form>
      <p className="login__demo">Demo: <code>local@grano-negro.test</code> · <code>demo1234</code>. Los datos se reinician cada noche.</p>
    </main>
  )
}
