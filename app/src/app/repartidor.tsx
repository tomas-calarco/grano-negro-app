import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Acento, Boton, MensajeError, Pantalla, Titulo, Vacio } from '@/componentes/ui';
import { api, formatoPrecio } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { color, espacio, radio, tipo } from '@/tema';

type PedidoResumen = {
  id: number;
  estado: 'EN_PREPARACION' | 'LISTO' | 'EN_CAMINO';
  direccion: string | null;
  total: number;
  cliente: { nombre: string };
  items: { id: number; cantidad: number; producto: { nombre: string } }[];
};

const ESTADO_REPARTIDOR = {
  EN_PREPARACION: 'Lo están preparando',
  LISTO: 'Listo para retirar del local',
  EN_CAMINO: 'En camino',
};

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

      {pedidos && pedidos.length > 0 && (
        <ScrollView contentContainerStyle={{ gap: espacio[3], paddingBottom: espacio[6] }} showsVerticalScrollIndicator={false}>
          {pedidos.map((p) => (
            <View key={p.id} style={estilos.tarjeta}>
              <View style={estilos.cabeza}>
                <Text style={[tipo.subtitulo, { color: color.crema }]}>#{p.id}</Text>
                <Text style={[tipo.etiqueta, { color: p.estado === 'LISTO' ? color.exito : color.textoSuave }]}>{ESTADO_REPARTIDOR[p.estado]}</Text>
              </View>
              <Text style={[tipo.cuerpoL, { color: color.crema }]}>{p.direccion}</Text>
              <Text style={[tipo.chico, { color: color.textoSuave }]}>
                Para {p.cliente.nombre} · {p.items.map((i) => `${i.cantidad}× ${i.producto.nombre}`).join(', ')}
              </Text>
              <Text style={[tipo.chico, { color: color.crema }]}>Cobrar en efectivo: {formatoPrecio(p.total)}</Text>
            </View>
          ))}
          <Text style={[tipo.chico, { color: color.textoSuave }]}>El mapa y el botón “Salí con el pedido” llegan en la próxima etapa.</Text>
          <Boton texto="Actualizar" variante="secundario" onPress={cargar} />
        </ScrollView>
      )}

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
  tarjeta: { backgroundColor: color.tostado, borderRadius: radio.md, padding: espacio[3], gap: espacio[2] },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[2] },
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[4] },
});
