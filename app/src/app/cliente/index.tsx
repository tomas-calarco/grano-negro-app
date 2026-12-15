import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Acento, Boton, MensajeError, Pantalla, Precio, Titulo } from '@/componentes/ui';
import { formatoPrecio, urlImagen, type Producto } from '@/lib/api';
import { useCarrito } from '@/lib/carrito';
import { useCarta } from '@/lib/carta';
import { useSesion } from '@/lib/sesion';
import { textoGratis, useTarjeta } from '@/lib/use-tarjeta';
import { conEspacio } from '@/lib/teclado';
import { color, espacio, fuente, radio, tipo } from '@/tema';

export default function CartaCliente() {
  const { usuario, salir } = useSesion();
  const { categorias, error, recargar } = useCarta();
  const { cantidadTotal, subtotal } = useCarrito();
  const { tarjeta } = useTarjeta();
  const [elegida, setElegida] = useState<number | null>(null);
  const [recargando, setRecargando] = useState(false);

  const activa = elegida ?? categorias?.[0]?.id ?? null;
  const productos = categorias?.find((c) => c.id === activa)?.productos ?? [];
  const nombre = usuario?.nombre.split(' ')[0];

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>La carta</Titulo>
          <Acento>Hola, {nombre}. ¿Qué te preparamos?</Acento>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Boton texto="Mis pedidos" variante="quieto" onPress={() => router.push('/cliente/pedidos')} />
          <Boton texto="Salir" variante="quieto" onPress={salir} />
        </View>
      </View>

      {tarjeta ? (
        <Pressable
          role="link"
          onPress={() => router.push('/cliente/sellos')}
          style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
            estilos.sellos,
            pressed && { opacity: 0.8 },
            focused && estilos.foco,
          ]}
        >
          <View style={estilos.contadorCarrito}>
            <Text style={[tipo.chico, { fontFamily: fuente.textoBold, color: color.crema }]}>
              {tarjeta.gratis > 0 ? tarjeta.gratis : `${tarjeta.sellos}/${tarjeta.meta}`}
            </Text>
          </View>
          <Text style={[tipo.chico, { flex: 1, color: color.crema }]}>
            {tarjeta.gratis > 0 ? textoGratis(tarjeta.gratis) : 'sellos para tu café gratis'}
          </Text>
          <Text style={[tipo.chico, { fontFamily: fuente.textoBold, color: color.caramelo, textDecorationLine: 'underline' }]}>Ver tarjeta</Text>
        </Pressable>
      ) : null}

      {categorias && (
        <View style={estilos.chips} role="tablist">
          {categorias.map((c) => {
            const esActiva = c.id === activa;
            return (
              <Pressable
                key={c.id}
                role="tab"
                aria-selected={esActiva}
                onPress={() => setElegida(c.id)}
                {...conEspacio(() => setElegida(c.id))}
                style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.chip, esActiva && estilos.chipActiva, focused && estilos.foco]}
              >
                <Text style={[tipo.chico, { fontFamily: fuente.textoBold, color: esActiva ? color.espresso : color.crema }]}>{c.nombre}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {error ? (
        <View style={{ gap: espacio[3] }}>
          <MensajeError>{error}</MensajeError>
          <Boton texto="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : null}
      {!categorias && !error ? <Text style={[tipo.chico, { color: color.textoSuave }]}>Cargando la carta…</Text> : null}

      <FlatList
        data={productos}
        keyExtractor={(p) => String(p.id)}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <FilaProducto producto={item} />}
        ItemSeparatorComponent={() => <View style={estilos.separador} />}
        contentContainerStyle={{ paddingBottom: cantidadTotal > 0 ? 112 : espacio[6] }}
        refreshControl={
          <RefreshControl
            refreshing={recargando}
            tintColor={color.caramelo}
            onRefresh={async () => {
              setRecargando(true);
              await recargar();
              setRecargando(false);
            }}
          />
        }
        ListFooterComponent={categorias ? <Text style={[tipo.chico, estilos.nota]}>Precios provisorios (PLACEHOLDER).</Text> : undefined}
      />

      {cantidadTotal > 0 && (
        <View style={estilos.barraCarrito}>
          <Pressable
            role="button"
            aria-label={`Ver carrito: ${cantidadTotal} productos, ${formatoPrecio(subtotal)}`}
            onPress={() => router.push('/cliente/carrito')}
            style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
              estilos.botonCarrito,
              pressed && { transform: [{ scale: 0.98 }] },
              focused && estilos.foco,
            ]}
          >
            <View style={estilos.contadorCarrito}>
              <Text style={[tipo.chico, { fontFamily: fuente.textoBold, color: color.crema }]}>{cantidadTotal}</Text>
            </View>
            <Text style={[tipo.cuerpo, { flex: 1, fontFamily: fuente.textoBold, color: color.espresso }]}>Ver carrito</Text>
            <Text style={[tipo.cuerpo, { fontFamily: fuente.textoBold, color: color.espresso }]}>{formatoPrecio(subtotal)}</Text>
          </Pressable>
        </View>
      )}
    </Pantalla>
  );
}

function FilaProducto({ producto }: { producto: Producto }) {
  return (
    <Pressable
      role="button"
      aria-label={`${producto.nombre}, ${formatoPrecio(producto.precio)}. Ver opciones`}
      onPress={() => router.push({ pathname: '/cliente/producto/[id]', params: { id: String(producto.id) } })}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        estilos.fila,
        pressed && { opacity: 0.8 },
        focused && estilos.foco,
      ]}
    >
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
        <View style={{ marginTop: espacio[1] }}>
          <Precio valor={formatoPrecio(producto.precio)} />
        </View>
      </View>
      <View style={estilos.mas} aria-hidden>
        <Text style={[tipo.cuerpoL, { color: color.espresso, lineHeight: 22 }]}>+</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[3] },
  sellos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[2],
    minHeight: 48,
    paddingHorizontal: espacio[3],
    marginBottom: espacio[3],
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: color.tostado,
  },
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
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], paddingVertical: espacio[3], borderRadius: radio.sm },
  foto: { width: 88, height: 88 },
  inicial: { width: 88, height: 88, borderRadius: 44, backgroundColor: color.tostado, alignItems: 'center', justifyContent: 'center' },
  mas: { width: 36, height: 36, borderRadius: 18, backgroundColor: color.caramelo, alignItems: 'center', justifyContent: 'center' },
  separador: { height: 1, backgroundColor: color.tostado },
  nota: { color: color.textoSuave, paddingTop: espacio[4] },
  barraCarrito: { position: 'absolute', left: 20, right: 20, bottom: espacio[4] },
  botonCarrito: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    minHeight: 60,
    paddingHorizontal: espacio[4],
    borderRadius: radio.pill,
    backgroundColor: color.caramelo,
  },
  contadorCarrito: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: espacio[2],
    borderRadius: 14,
    backgroundColor: color.cereza,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
