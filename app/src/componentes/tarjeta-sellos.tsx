import { StyleSheet, Text, View } from 'react-native';
import { textoGratis, type Tarjeta } from '@/lib/use-tarjeta';
import { color, espacio, radio, tipo } from '@/tema';

// La tarjeta de cartón: 9 granos para sellar y el 10.º, que es el café gratis
export function TarjetaSellos({ tarjeta }: { tarjeta: Tarjeta }) {
  const { meta, sellos, gratis } = tarjeta;
  // Con un café gratis para usar, la tarjeta se muestra completa
  const llenos = gratis > 0 ? meta : sellos;
  const faltan = meta - sellos;
  return (
    <View style={estilos.tarjeta}>
      <View
        role="img"
        aria-label={gratis > 0 ? `Tarjeta completa. ${textoGratis(gratis)}.` : `${sellos} de ${meta} sellos.`}
        style={estilos.granos}
      >
        {Array.from({ length: meta + 1 }, (_, i) => (
          <View key={i} style={estilos.lugar}>
            {i === meta ? <Premio listo={gratis > 0} /> : <Grano sellado={i < llenos} inclinado={i % 2 === 0} />}
          </View>
        ))}
      </View>
      <Text style={[tipo.subtitulo, { color: color.espresso }]}>
        {gratis > 0 ? textoGratis(gratis) : faltan === 1 ? 'Te falta 1 café' : `Te faltan ${faltan} cafés`}
      </Text>
      <Text style={[tipo.chico, { color: color.textoSuaveClaro }]}>
        {gratis > 0
          ? `Usalo en el carrito, en tu próximo pedido con café.${sellos > 0 ? ` Además, ya sumaste ${sellos} para la siguiente.` : ''}`
          : 'y el próximo va por nuestra cuenta.'}
      </Text>
    </View>
  );
}

function Grano({ sellado, inclinado }: { sellado: boolean; inclinado: boolean }) {
  return (
    <View style={[estilos.grano, sellado ? estilos.granoSellado : estilos.granoVacio, { transform: [{ rotate: inclinado ? '-24deg' : '18deg' }] }]}>
      <View style={[estilos.surco, { backgroundColor: sellado ? color.crema : color.textoSuave }]} />
    </View>
  );
}

function Premio({ listo }: { listo: boolean }) {
  return (
    <View style={[estilos.premio, listo && { backgroundColor: color.cereza }]}>
      <Text style={[tipo.etiqueta, { letterSpacing: 0, color: listo ? color.crema : color.cereza }]}>Gratis</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: color.crema, borderRadius: radio.md, padding: espacio[4], gap: espacio[1] },
  granos: { flexDirection: 'row', flexWrap: 'wrap', rowGap: espacio[3], marginBottom: espacio[3] },
  lugar: { width: '20%', height: 56, alignItems: 'center', justifyContent: 'center' },
  grano: { width: 32, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  granoSellado: { backgroundColor: color.cereza },
  granoVacio: { borderWidth: 2, borderColor: color.textoSuave },
  surco: { width: 3, height: 30, borderRadius: 2 },
  premio: { width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: color.cereza, alignItems: 'center', justifyContent: 'center' },
});
