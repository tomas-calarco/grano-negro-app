import { RUTA_CARTA } from '@/lib/rutas';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Acento, Boton, EstadoBadge, MensajeError, Pantalla, Titulo, Vacio } from '@/componentes/ui';
import { api, formatoFecha, formatoPrecio, type Pedido } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { color, espacio, tipo } from '@/tema';

export default function MisPedidos() {
  const { token } = useSesion();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState('');
  const [recargando, setRecargando] = useState(false);

  // Se vuelve a pedir cada vez que se entra a la pantalla, así los estados están al día
  useFocusEffect(
    useCallback(() => {
      api<{ pedidos: Pedido[] }>('/api/pedidos', { token })
        .then((d) => setPedidos(d.pedidos))
        .catch((e) => setError(e instanceof Error ? e.message : 'No pudimos cargar tus pedidos.'));
    }, [token]),
  );

  async function recargar() {
    setRecargando(true);
    try {
      const d = await api<{ pedidos: Pedido[] }>('/api/pedidos', { token });
      setPedidos(d.pedidos);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos cargar tus pedidos.');
    } finally {
      setRecargando(false);
    }
  }

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace(RUTA_CARTA);
  }

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>Mis pedidos</Titulo>
          <Acento>Todo lo que pediste en Grano Negro.</Acento>
        </View>
        <Boton texto="Volver" variante="quieto" onPress={volver} />
      </View>

      {error ? <MensajeError>{error}</MensajeError> : null}
      {!pedidos && !error ? <Text style={[tipo.chico, { color: color.textoSuave }]}>Cargando…</Text> : null}

      {pedidos?.length === 0 ? (
        <Vacio titulo="Todavía no pediste nada" frase="Tu primer café te está esperando." accion={<Boton texto="Ver la carta" onPress={volver} />} />
      ) : (
        <FlatList
          data={pedidos ?? []}
          keyExtractor={(p) => String(p.id)}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={estilos.separador} />}
          refreshControl={<RefreshControl refreshing={recargando} tintColor={color.caramelo} onRefresh={recargar} />}
          renderItem={({ item }) => (
            <Pressable
              role="button"
              aria-label={`Pedido ${item.id}, ${formatoPrecio(item.total)}. Ver detalle`}
              onPress={() => router.push({ pathname: '/cliente/pedido/[id]', params: { id: String(item.id) } })}
              style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
                estilos.fila,
                pressed && { opacity: 0.8 },
                focused && estilos.foco,
              ]}
            >
              <View style={{ flex: 1, gap: espacio[1] }}>
                <Text style={[tipo.subtitulo, { color: color.crema }]}>#{item.id}</Text>
                <Text style={[tipo.chico, { color: color.textoSuave }]} numberOfLines={1}>
                  {item.items.map((i) => `${i.cantidad}× ${i.producto.nombre}`).join(', ')}
                </Text>
                <Text style={[tipo.chico, { color: color.textoSuave }]}>
                  {formatoFecha(item.creadoEn)} · {item.tipoEntrega === 'ENVIO' ? 'Envío' : 'Retiro'}
                </Text>
                <View style={{ marginTop: espacio[1] }}>
                  <EstadoBadge estado={item.estado} tipoEntrega={item.tipoEntrega} estadoPago={item.estadoPago} />
                </View>
              </View>
              <Text style={[tipo.cuerpoL, { color: color.crema, alignSelf: 'flex-start' }]}>{formatoPrecio(item.total)}</Text>
            </Pressable>
          )}
        />
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[3] },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], paddingVertical: espacio[3] },
  separador: { height: 1, backgroundColor: color.tostado },
  foco: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espuma, outlineOffset: 3 } as object,
});
