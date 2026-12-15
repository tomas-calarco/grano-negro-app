import { Image } from 'expo-image';
import { RUTA_CARTA } from '@/lib/rutas';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Boton, Contador, OpcionElegible, Precio } from '@/componentes/ui';
import { formatoPrecio, urlImagen, type Opcion } from '@/lib/api';
import { MAX_CANTIDAD, useCarrito } from '@/lib/carrito';
import { useCarta } from '@/lib/carta';
import { conEspacio } from '@/lib/teclado';
import { ANCHO_MAXIMO_WEB, MARGEN, color, espacio, radio, tipo } from '@/tema';

// Hoja crema con el detalle del producto: opciones, cantidad y "Agregar"
export default function DetalleProducto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { buscarProducto, categorias } = useCarta();
  const { agregar } = useCarrito();
  const producto = buscarProducto(Number(id));

  // Por defecto queda elegida la primera opción de cada grupo de "elegir una" (la más barata)
  const [elegidas, setElegidas] = useState<Record<number, number[]>>(() =>
    Object.fromEntries((producto?.grupos ?? []).filter((g) => g.unica && g.opciones[0]).map((g) => [g.id, [g.opciones[0].id]])),
  );
  const [cantidad, setCantidad] = useState(1);

  function cerrar() {
    if (router.canGoBack()) router.back();
    else router.replace(RUTA_CARTA);
  }

  if (!producto) {
    return (
      <SafeAreaView style={estilos.fondo}>
        <View style={[estilos.columna, { paddingTop: espacio[6], gap: espacio[4] }]}>
          <Text style={[tipo.titulo, { color: color.espresso }]}>{categorias ? 'No encontramos ese producto' : 'Cargando…'}</Text>
          {categorias ? <Boton texto="Volver a la carta" onPress={cerrar} /> : null}
        </View>
      </SafeAreaView>
    );
  }

  const opcionesElegidas: Opcion[] = producto.grupos.flatMap((g) => g.opciones.filter((o) => elegidas[g.id]?.includes(o.id)));
  const unitario = producto.precio + opcionesElegidas.reduce((s, o) => s + o.recargo, 0);

  function tocar(grupoId: number, opcionId: number, unica: boolean) {
    setElegidas((actual) => {
      const delGrupo = actual[grupoId] ?? [];
      if (unica) return { ...actual, [grupoId]: [opcionId] };
      return {
        ...actual,
        [grupoId]: delGrupo.includes(opcionId) ? delGrupo.filter((x) => x !== opcionId) : [...delGrupo, opcionId],
      };
    });
  }

  function agregarAlCarrito() {
    if (!producto) return;
    agregar(producto, opcionesElegidas, cantidad);
    cerrar();
  }

  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'bottom', 'left', 'right']}>
      <View style={estilos.columna}>
        <View style={estilos.barra}>
          <Boton texto="Cerrar" variante="quieto" claro onPress={cerrar} />
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: espacio[5] }} showsVerticalScrollIndicator={false}>
          {producto.imagen ? (
            <Image source={urlImagen(producto.imagen)} style={estilos.foto} contentFit="contain" accessibilityLabel={`Foto de ${producto.nombre}`} />
          ) : null}
          <Text role="heading" aria-level={1} style={[tipo.titulo, { color: color.espresso }]}>{producto.nombre}</Text>
          <Text style={[tipo.cuerpo, { color: color.textoSuaveClaro, marginTop: espacio[1] }]}>{producto.descripcion}</Text>
          <View style={{ marginTop: espacio[3] }}>
            <Precio valor={formatoPrecio(producto.precio)} grande />
          </View>

          {producto.grupos.map((g) => (
            <View key={g.id} style={estilos.grupo} role={g.unica ? 'radiogroup' : 'group'} aria-label={g.nombre}>
              <View style={estilos.grupoTitulo}>
                <Text style={[tipo.subtitulo, { color: color.espresso }]}>{g.nombre}</Text>
                <Text style={[tipo.etiqueta, { color: color.textoSuaveClaro }]}>{g.unica ? 'Elegí una' : 'Opcional'}</Text>
              </View>
              {g.opciones.map((o) => (
                <OpcionElegible
                  key={o.id}
                  texto={o.nombre}
                  detalle={o.recargo ? `+ ${formatoPrecio(o.recargo)}` : undefined}
                  elegida={Boolean(elegidas[g.id]?.includes(o.id))}
                  multiple={!g.unica}
                  onPress={() => tocar(g.id, o.id, g.unica)}
                  {...conEspacio(() => tocar(g.id, o.id, g.unica))}
                />
              ))}
            </View>
          ))}
        </ScrollView>

        <View style={estilos.pie}>
          <Contador valor={cantidad} onCambiar={setCantidad} max={MAX_CANTIDAD} claro nombre={producto.nombre} />
          <View style={{ flex: 1 }}>
            <Boton texto={`Agregar ${formatoPrecio(unitario * cantidad)}`} onPress={agregarAlCarrito} compacto />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: color.crema },
  columna: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? ANCHO_MAXIMO_WEB : undefined,
    alignSelf: 'center',
    paddingHorizontal: MARGEN,
  },
  barra: { alignItems: 'flex-end', paddingTop: espacio[2] },
  foto: { width: '100%', height: 200, marginBottom: espacio[3] },
  grupo: { marginTop: espacio[5], gap: espacio[2] },
  grupoTitulo: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: espacio[1] },
  pie: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    paddingVertical: espacio[3],
    borderTopWidth: 1,
    borderTopColor: 'rgba(74,44,29,0.2)',
    borderTopLeftRadius: radio.sm,
  },
});
