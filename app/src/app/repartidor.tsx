import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Acento, Boton, MensajeError, Pantalla, Titulo, Vacio } from '@/componentes/ui';
import { api } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { espacio } from '@/tema';

type PedidoResumen = { id: number };

export default function Repartidor() {
  const { usuario, token, salir } = useSesion();
  const [pedidos, setPedidos] = useState<PedidoResumen[] | null>(null);
  const [error, setError] = useState('');

  async function cargar() {
    try {
      const datos = await api<{ pedidos: PedidoResumen[] }>('/api/repartidor/pedidos', { token });
      setError('');
      setPedidos(datos.pedidos);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos cargar tus pedidos.');
    }
  }

  useEffect(() => {
    api<{ pedidos: PedidoResumen[] }>('/api/repartidor/pedidos', { token })
      .then((datos) => setPedidos(datos.pedidos))
      .catch((e) => setError(e instanceof Error ? e.message : 'No pudimos cargar tus pedidos.'));
  }, [token]);

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>Mis pedidos</Titulo>
          <Acento>Buen turno, {usuario?.nombre.split(' ')[0]}.</Acento>
        </View>
        <Boton texto="Salir" variante="quieto" onPress={salir} />
      </View>

      {error ? <MensajeError>{error}</MensajeError> : null}

      {pedidos?.length === 0 && (
        <Vacio
          titulo="Todavía no hay pedidos"
          frase="Cuando el local te asigne uno, aparece acá."
          accion={<Boton texto="Actualizar" variante="secundario" onPress={cargar} />}
        />
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[4] },
});
