import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { almacen } from './almacen';
import { api, type Usuario } from './api';
import { desactivarAvisos } from './avisos';

const CLAVE = 'gn-token';

type Sesion = {
  usuario: Usuario | null;
  token: string | null;
  cargando: boolean;
  entrar: (email: string, password: string) => Promise<Usuario>;
  salir: () => Promise<void>;
};

const SesionContexto = createContext<Sesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  // Al abrir la app, si hay un token guardado, el servidor confirma quién es
  useEffect(() => {
    (async () => {
      try {
        const guardado = await almacen.leer(CLAVE);
        if (!guardado) return;
        const { usuario } = await api<{ usuario: Usuario }>('/api/auth/yo', { token: guardado });
        if (usuario.rol === 'LOCAL') {
          await almacen.borrar(CLAVE);
          return;
        }
        setToken(guardado);
        setUsuario(usuario);
      } catch {
        await almacen.borrar(CLAVE);
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  async function entrar(email: string, password: string) {
    const datos = await api<{ token: string; usuario: Usuario }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    if (datos.usuario.rol === 'LOCAL') {
      throw new Error('La cuenta del local entra desde el panel web, no desde la app.');
    }
    await almacen.guardar(CLAVE, datos.token);
    setToken(datos.token);
    setUsuario(datos.usuario);
    return datos.usuario;
  }

  async function salir() {
    if (usuario?.rol === 'CLIENTE') await desactivarAvisos(token);
    await almacen.borrar(CLAVE);
    setToken(null);
    setUsuario(null);
  }

  return (
    <SesionContexto.Provider value={{ usuario, token, cargando, entrar, salir }}>
      {children}
    </SesionContexto.Provider>
  );
}

export function useSesion() {
  const sesion = useContext(SesionContexto);
  if (!sesion) throw new Error('useSesion tiene que usarse dentro de ProveedorSesion');
  return sesion;
}
