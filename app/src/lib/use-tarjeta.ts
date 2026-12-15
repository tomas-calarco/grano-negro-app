import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { api } from './api';
import { useSesion } from './sesion';

// meta: cuántos sellos hacen falta; sellos: los que hay en la tarjeta actual; gratis: cafés gratis para usar
export type Tarjeta = { meta: number; sellos: number; gratis: number };

// La tarjeta de sellos, que calcula el servidor. Se pide de nuevo cada vez que se entra a la pantalla.
export function useTarjeta() {
  const { token } = useSesion();
  const [tarjeta, setTarjeta] = useState<Tarjeta | null>(null);
  const [error, setError] = useState('');
  useFocusEffect(
    useCallback(() => {
      let activo = true;
      api<Tarjeta>('/api/pedidos/sellos', { token })
        .then((t) => activo && (setTarjeta(t), setError('')))
        .catch((e) => activo && setError(e instanceof Error ? e.message : 'No pudimos cargar tu tarjeta.'));
      return () => {
        activo = false;
      };
    }, [token]),
  );
  return { tarjeta, error };
}

export const textoGratis = (n: number) => (n === 1 ? 'Tenés un café gratis' : `Tenés ${n} cafés gratis`);
