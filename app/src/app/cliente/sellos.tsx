import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { TarjetaSellos } from '@/componentes/tarjeta-sellos';
import { Acento, Boton, MensajeError, Pantalla, Titulo } from '@/componentes/ui';
import { RUTA_CARTA } from '@/lib/rutas';
import { useTarjeta } from '@/lib/use-tarjeta';
import { color, espacio, tipo } from '@/tema';

export default function Sellos() {
  const { tarjeta, error } = useTarjeta();

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace(RUTA_CARTA);
  }

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>Tus sellos</Titulo>
          <Acento>El 10.º café va de regalo.</Acento>
        </View>
        <Boton texto="Volver" variante="quieto" onPress={volver} />
      </View>
      {error ? <MensajeError>{error}</MensajeError> : null}
      {!tarjeta && !error ? <Text style={[tipo.chico, { color: color.textoSuave }]}>Cargando…</Text> : null}
      {tarjeta ? (
        <ScrollView contentContainerStyle={{ gap: espacio[4], paddingBottom: espacio[6] }} showsVerticalScrollIndicator={false}>
          <TarjetaSellos tarjeta={tarjeta} />
          <Text style={[tipo.cuerpo, { color: color.textoSuave }]}>
            Cada café que te entregamos suma un sello. Con {tarjeta.meta}, el siguiente es gratis: elegís usarlo en el carrito y
            descontamos el café más caro del pedido, con sus extras.
          </Text>
          <Boton texto="Ver la carta" onPress={() => router.dismissTo(RUTA_CARTA)} />
        </ScrollView>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[4] },
});
