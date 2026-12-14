import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Acento, Boton, MensajeError, Pantalla, Titulo } from '@/componentes/ui';
import { api, formatoPrecio, urlImagen, type Categoria, type Producto } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { color, espacio, radio, tipo } from '@/tema';

export default function Cliente() {
  const { usuario, salir } = useSesion();
  const [categorias, setCategorias] = useState<Categoria[] | null>(null);
  const [activa, setActiva] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [recargando, setRecargando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const datos = await api<{ categorias: Categoria[] }>('/api/carta');
      setError('');
      setCategorias(datos.categorias);
      setActiva((a) => a ?? datos.categorias[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos cargar la carta.');
    }
  }, []);

  useEffect(() => {
    api<{ categorias: Categoria[] }>('/api/carta')
      .then((datos) => {
        setCategorias(datos.categorias);
        setActiva(datos.categorias[0]?.id ?? null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'No pudimos cargar la carta.'));
  }, []);

  const productos = categorias?.find((c) => c.id === activa)?.productos ?? [];
  const nombre = usuario?.nombre.split(' ')[0];

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>La carta</Titulo>
          <Acento>Hola, {nombre}. ¿Qué te preparamos?</Acento>
        </View>
        <Boton texto="Salir" variante="quieto" onPress={salir} />
      </View>

      {categorias && (
        <View style={estilos.chips} role="tablist">
          {categorias.map((c) => {
            const elegida = c.id === activa;
            return (
              <Pressable
                key={c.id}
                role="tab"
                aria-selected={elegida}
                onPress={() => setActiva(c.id)}
                style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.chip, elegida && estilos.chipActiva, focused && estilos.foco]}
              >
                <Text style={[tipo.chico, { fontFamily: 'DMSans_700Bold', color: elegida ? color.espresso : color.crema }]}>{c.nombre}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {error ? (
        <View style={{ gap: espacio[3] }}>
          <MensajeError>{error}</MensajeError>
          <Boton texto="Reintentar" variante="secundario" onPress={cargar} />
        </View>
      ) : null}
      {!categorias && !error ? <Text style={[tipo.chico, { color: color.textoSuave }]}>Cargando la carta…</Text> : null}

      <FlatList
        data={productos}
        keyExtractor={(p) => String(p.id)}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <FilaProducto producto={item} />}
        ItemSeparatorComponent={() => <View style={estilos.separador} />}
        contentContainerStyle={{ paddingBottom: espacio[6] }}
        refreshControl={
          <RefreshControl
            refreshing={recargando}
            tintColor={color.caramelo}
            onRefresh={async () => {
              setRecargando(true);
              await cargar();
              setRecargando(false);
            }}
          />
        }
        ListFooterComponent={
          categorias ? <Text style={[tipo.chico, estilos.nota]}>Precios provisorios (PLACEHOLDER). El carrito llega en la próxima etapa.</Text> : undefined
        }
      />
    </Pantalla>
  );
}

function FilaProducto({ producto }: { producto: Producto }) {
  return (
    <View style={estilos.fila}>
      {producto.imagen ? (
        <Image source={urlImagen(producto.imagen)} style={estilos.foto} contentFit="contain" accessibilityLabel={`Foto de ${producto.nombre}`} />
      ) : (
        <View style={estilos.inicial} aria-hidden>
          <Text style={[tipo.subtitulo, { color: color.crema }]}>{producto.nombre[0]}</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: espacio[1] }}>
        <Text style={[tipo.subtitulo, { color: color.crema }]}>{producto.nombre}</Text>
        <Text style={[tipo.chico, { color: color.textoSuave }]}>{producto.descripcion}</Text>
        <View style={estilos.precio}>
          <Text style={[tipo.chico, { fontFamily: 'DMSans_700Bold', color: color.crema }]}>{formatoPrecio(producto.precio)}</Text>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[4] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2], marginBottom: espacio[3] },
  chip: {
    minHeight: 44,
    paddingHorizontal: espacio[3],
    justifyContent: 'center',
    borderRadius: radio.pill,
    borderWidth: 1,
    borderColor: color.tostado,
  },
  chipActiva: { backgroundColor: color.crema, borderColor: color.crema },
  foco: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espuma, outlineOffset: 3 } as object,
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], paddingVertical: espacio[3] },
  foto: { width: 88, height: 88 },
  inicial: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: color.tostado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  precio: {
    alignSelf: 'flex-start',
    marginTop: espacio[1],
    paddingHorizontal: espacio[2],
    paddingVertical: espacio[1],
    borderRadius: radio.sm,
    backgroundColor: color.cereza,
  },
  separador: { height: 1, backgroundColor: color.tostado },
  nota: { color: color.textoSuave, paddingTop: espacio[4] },
});
