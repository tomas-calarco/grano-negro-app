import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { almacen } from '@/lib/almacen';
import { api } from '@/lib/api';
import { alTocarAviso } from '@/lib/avisos';
import { useSesion } from '@/lib/sesion';
import { ANCHO_MAXIMO_WEB, color, espacio, fuente, radio, tipo } from '@/tema';

const CLAVE = 'gn-avisados';
const CADA_MS = 10000;

const abrirPedido = (id: number) => router.push({ pathname: '/cliente/pedido/[id]', params: { id: String(id) } });

// "Tu pedido salió": aparece arriba de cualquier pantalla del cliente, una vez por pedido
export function AvisoSalida() {
  const { token } = useSesion();
  const { top } = useSafeAreaInsets();
  const pathname = usePathname();
  const [pedidoId, setPedidoId] = useState<number | null>(null);

  useEffect(() => alTocarAviso(abrirPedido), []);

  useEffect(() => {
    if (!token) return;
    let activo = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const consultar = async () => {
      try {
        const { pedidos } = await api<{ pedidos: { id: number }[] }>('/api/pedidos/en-camino', { token });
        // Los que ya se avisaron quedan guardados, así no se repiten al volver a abrir la app
        const avisados = ((await almacen.leer(CLAVE)) ?? '').split(',').map(Number).filter(Boolean);
        const nuevo = pedidos.find((p) => !avisados.includes(p.id));
        if (activo && nuevo) {
          await almacen.guardar(CLAVE, [...avisados, nuevo.id].slice(-20).join(','));
          setPedidoId(nuevo.id);
        }
      } catch {
        // Sin conexión: se prueba de nuevo en la próxima vuelta
      }
      if (activo) timer = setTimeout(consultar, CADA_MS);
    };
    consultar();
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [token]);

  // Si ya está mirando ese pedido, no hace falta avisarle
  if (pedidoId && pathname === `/cliente/pedido/${pedidoId}`) setPedidoId(null);
  if (!pedidoId) return null;
  return (
    <View style={[estilos.lugar, { top: top + espacio[2] }]} pointerEvents="box-none">
      <Animated.View entering={FadeInUp.duration(250)} style={estilos.aviso} role="alert">
        <View style={{ flex: 1 }}>
          <Text style={[tipo.subtitulo, { color: color.espresso }]}>Tu pedido salió</Text>
          <Text style={[tipo.chico, { color: color.textoSuaveClaro }]}>El repartidor ya tiene el #{pedidoId}.</Text>
        </View>
        <Accion
          texto="Seguirlo"
          onPress={() => {
            setPedidoId(null);
            abrirPedido(pedidoId);
          }}
        />
        <Accion texto="Cerrar" onPress={() => setPedidoId(null)} />
      </Animated.View>
    </View>
  );
}

function Accion({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.accion, focused && estilos.foco]}
    >
      <Text style={[tipo.chico, { color: color.espresso, fontFamily: fuente.textoBold, textDecorationLine: 'underline' }]}>{texto}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  lugar: { position: 'absolute', left: espacio[2], right: espacio[2], alignItems: 'center', zIndex: 10 },
  aviso: {
    width: '100%',
    maxWidth: ANCHO_MAXIMO_WEB - espacio[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[1],
    paddingVertical: espacio[2],
    paddingLeft: espacio[3],
    paddingRight: espacio[2],
    backgroundColor: color.crema,
    borderRadius: radio.md,
    borderWidth: 2,
    borderColor: color.espresso,
  },
  accion: { minHeight: 48, justifyContent: 'center', paddingHorizontal: espacio[2], borderRadius: radio.sm },
  foco: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espresso } as object,
});
