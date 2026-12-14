import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type Categoria, type Producto } from './api';

type Carta = {
  categorias: Categoria[] | null;
  costoEnvio: number | null;
  error: string;
  recargar: () => Promise<void>;
  buscarProducto: (id: number) => Producto | undefined;
};

const CartaContexto = createContext<Carta | null>(null);

// Carga la carta una vez y la comparte entre la lista, el detalle y el carrito
export function ProveedorCarta({ children }: { children: ReactNode }) {
  const [categorias, setCategorias] = useState<Categoria[] | null>(null);
  const [costoEnvio, setCostoEnvio] = useState<number | null>(null);
  const [error, setError] = useState('');

  const pedir = useCallback(
    () =>
      Promise.all([api<{ categorias: Categoria[] }>('/api/carta'), api<{ costoEnvio: number }>('/api/negocio')]),
    [],
  );

  useEffect(() => {
    pedir()
      .then(([carta, negocio]) => {
        setCategorias(carta.categorias);
        setCostoEnvio(negocio.costoEnvio);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'No pudimos cargar la carta.'));
  }, [pedir]);

  const recargar = useCallback(async () => {
    try {
      const [carta, negocio] = await pedir();
      setCategorias(carta.categorias);
      setCostoEnvio(negocio.costoEnvio);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos cargar la carta.');
    }
  }, [pedir]);

  const buscarProducto = useCallback(
    (id: number) => categorias?.flatMap((c) => c.productos).find((p) => p.id === id),
    [categorias],
  );

  return (
    <CartaContexto.Provider value={{ categorias, costoEnvio, error, recargar, buscarProducto }}>
      {children}
    </CartaContexto.Provider>
  );
}

export function useCarta() {
  const carta = useContext(CartaContexto);
  if (!carta) throw new Error('useCarta tiene que usarse dentro de ProveedorCarta');
  return carta;
}
