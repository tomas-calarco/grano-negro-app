import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ANCHO_MAXIMO_WEB, MARGEN, color, espacio, fuente, radio, tipo } from '@/tema';

// Contenedor de cada pantalla: fondo espresso, márgenes seguros y, en la web, ancho de celular.
// El contenido entra subiendo 12px (se desactiva solo si el sistema pide menos movimiento).
export function Pantalla({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'left', 'right']}>
      <Animated.View entering={FadeInDown.duration(250).withInitialValues({ transform: [{ translateY: 12 }] })} style={estilos.columna}>
        {children}
      </Animated.View>
    </SafeAreaView>
  );
}

export function Titulo({ children, display }: { children: ReactNode; display?: boolean }) {
  return (
    <Text role="heading" aria-level={1} style={[display ? tipo.display : tipo.titulo, { color: color.crema }]}>
      {children}
    </Text>
  );
}

export function Acento({ children }: { children: ReactNode }) {
  return <Text style={[tipo.acento, { color: color.textoSuave }]}>{children}</Text>;
}

type BotonProps = {
  texto: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'quieto';
  // claro: el botón está sobre la hoja crema (texto y foco en espresso)
  claro?: boolean;
  // compacto: menos relleno a los costados, para botones que comparten fila
  compacto?: boolean;
  cargando?: boolean;
  deshabilitado?: boolean;
};

export function Boton({ texto, onPress, variante = 'primario', cargando, deshabilitado, claro, compacto }: BotonProps) {
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable
      role="button"
      onPress={onPress}
      disabled={inactivo}
      aria-disabled={inactivo}
      aria-busy={cargando}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        estilos.boton,
        variante === 'secundario' && estilos.botonSecundario,
        variante === 'quieto' && estilos.botonQuieto,
        compacto && { paddingHorizontal: espacio[3] },
        inactivo && estilos.botonInactivo,
        pressed && !inactivo && estilos.botonPresionado,
        focused && (claro ? estilos.focoClaro : estilos.foco),
      ]}
    >
      <Text
        style={[
          estilos.botonTexto,
          variante !== 'primario' && { color: claro ? color.espresso : variante === 'quieto' ? color.caramelo : color.crema },
          variante === 'secundario' && claro && { color: color.espresso },
          variante === 'quieto' && { textDecorationLine: 'underline' },
          inactivo && { color: color.textoSuave },
        ]}
      >
        {cargando ? 'Un momento…' : texto}
      </Text>
    </Pressable>
  );
}

export function Campo({ etiqueta, error, ...props }: TextInputProps & { etiqueta: string; error?: string }) {
  const [enfocado, setEnfocado] = useState(false);
  return (
    <View style={{ gap: espacio[2] }}>
      <Text style={[tipo.etiqueta, { color: color.crema }]}>{etiqueta}</Text>
      <TextInput
        accessibilityLabel={etiqueta}
        aria-invalid={Boolean(error)}
        placeholderTextColor={color.textoSuave}
        selectionColor={color.caramelo}
        {...props}
        onFocus={(e) => { setEnfocado(true); props.onFocus?.(e); }}
        onBlur={(e) => { setEnfocado(false); props.onBlur?.(e); }}
        style={[estilos.input, props.style, enfocado && estilos.inputFoco, Boolean(error) && estilos.inputError]}
      />
    </View>
  );
}

export function MensajeError({ children }: { children: ReactNode }) {
  return (
    <Text role="alert" style={[tipo.chico, { color: color.error }]}>
      {children}
    </Text>
  );
}

// Estado vacío: título corto, frase en Fraunces y, si hay, una acción
export function Vacio({ titulo, frase, accion }: { titulo: string; frase: string; accion?: ReactNode }) {
  return (
    <View style={estilos.vacio}>
      <Text style={[tipo.subtitulo, { color: color.crema }]}>{titulo}</Text>
      <Acento>{frase}</Acento>
      {accion ? <View style={{ marginTop: espacio[3] }}>{accion}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: color.espresso },
  columna: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? ANCHO_MAXIMO_WEB : undefined,
    alignSelf: 'center',
    paddingHorizontal: MARGEN,
  },
  boton: {
    minHeight: 52,
    paddingHorizontal: 28,
    borderRadius: radio.pill,
    backgroundColor: color.caramelo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonSecundario: { backgroundColor: 'transparent', borderWidth: 2, borderColor: color.crema, minHeight: 48 },
  botonQuieto: { backgroundColor: 'transparent', minHeight: 48, paddingHorizontal: espacio[2] },
  botonInactivo: { backgroundColor: color.tostado, borderColor: color.tostado },
  botonPresionado: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  botonTexto: { fontFamily: fuente.textoBold, fontSize: 16, lineHeight: 20, color: color.espresso },
  focoClaro: Platform.select({ web: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espresso, outlineOffset: 3 } as object, default: {} }),
  foco: Platform.select({ web: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espuma, outlineOffset: 3 } as object, default: {} }),
  input: {
    minHeight: 52,
    paddingHorizontal: espacio[3],
    borderRadius: radio.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: color.tostado,
    color: color.crema,
    fontFamily: fuente.texto,
    fontSize: 16,
  },
  inputFoco: { borderColor: color.caramelo },
  inputError: { borderColor: color.error },
  vacio: { flex: 1, justifyContent: 'center', gap: espacio[2], paddingBottom: espacio[7] },
});

// ---- Etapa 2: piezas del pedido ----

// Cómo ve el cliente cada estado. Con envío, "Listo" (esperando al repartidor) se sigue mostrando como "Preparando".
export function textoEstado(
  estado: string,
  tipoEntrega: 'RETIRO' | 'ENVIO',
  estadoPago?: string | null,
): { texto: string; fondo: string } {
  if (estado === 'RECIBIDO' && estadoPago === 'PENDIENTE') return { texto: 'Esperando el pago', fondo: color.aviso };
  switch (estado) {
    case 'RECIBIDO':
      return { texto: 'Esperando confirmación', fondo: color.textoSuave };
    case 'EN_PREPARACION':
      return { texto: 'Preparando', fondo: color.aviso };
    case 'LISTO':
      return tipoEntrega === 'RETIRO'
        ? { texto: 'Listo para retirar', fondo: color.exito }
        : { texto: 'Preparando', fondo: color.aviso };
    case 'EN_CAMINO':
      return { texto: 'En camino', fondo: color.exito };
    case 'ENTREGADO':
      return { texto: 'Entregado', fondo: color.crema };
    case 'CANCELADO':
      return { texto: 'Cancelado', fondo: color.error };
    default:
      return { texto: estado, fondo: color.textoSuave };
  }
}

// El estado siempre va con texto, no solo con color
export function EstadoBadge({
  estado,
  tipoEntrega,
  estadoPago,
}: {
  estado: string;
  tipoEntrega: 'RETIRO' | 'ENVIO';
  estadoPago?: string | null;
}) {
  const e = textoEstado(estado, tipoEntrega, estadoPago);
  return (
    <View style={[estilosPedido.badge, { backgroundColor: e.fondo }]}>
      <Text style={[tipo.etiqueta, { color: color.espresso }]}>{e.texto}</Text>
    </View>
  );
}

export function Precio({ valor, grande }: { valor: string; grande?: boolean }) {
  return (
    <View style={estilosPedido.precio}>
      <Text style={[grande ? tipo.cuerpoL : tipo.chico, { fontFamily: fuente.textoBold, color: color.crema }]}>{valor}</Text>
    </View>
  );
}

// Fila elegible: radio (elegir una) o casilla (varias). Pensada para la hoja crema.
export function OpcionElegible({
  texto,
  detalle,
  elegida,
  multiple,
  onPress,
}: {
  texto: string;
  detalle?: string;
  elegida: boolean;
  multiple?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role={multiple ? 'checkbox' : 'radio'}
      aria-checked={elegida}
      onPress={onPress}
      style={({ focused }: { pressed: boolean; focused?: boolean }) => [
        estilosPedido.opcion,
        elegida && estilosPedido.opcionElegida,
        focused && estilosPedido.focoClaro,
      ]}
    >
      <View style={[estilosPedido.marca, multiple ? { borderRadius: 4 } : { borderRadius: 12 }, elegida && estilosPedido.marcaElegida]}>
        {elegida ? <View style={[estilosPedido.marcaPunto, multiple ? { borderRadius: 2 } : { borderRadius: 5 }]} /> : null}
      </View>
      <Text style={[tipo.cuerpo, { flex: 1, color: color.espresso }]}>{texto}</Text>
      {detalle ? <Text style={[tipo.chico, { color: color.textoSuaveClaro }]}>{detalle}</Text> : null}
    </Pressable>
  );
}

// − 2 +  (claro = sobre la hoja crema)
export function Contador({
  valor,
  onCambiar,
  min = 1,
  max = 20,
  claro,
  nombre,
}: {
  valor: number;
  onCambiar: (n: number) => void;
  min?: number;
  max?: number;
  claro?: boolean;
  nombre: string;
}) {
  const tinta = claro ? color.espresso : color.crema;
  const boton = (signo: string, delta: number, etiqueta: string, inactivo: boolean) => (
    <Pressable
      role="button"
      aria-label={etiqueta}
      disabled={inactivo}
      onPress={() => onCambiar(valor + delta)}
      style={({ focused }: { pressed: boolean; focused?: boolean }) => [
        estilosPedido.contadorBoton,
        { borderColor: tinta, opacity: inactivo ? 0.35 : 1 },
        focused && (claro ? estilosPedido.focoClaro : estilos.foco),
      ]}
    >
      <Text style={[tipo.cuerpoL, { color: tinta, lineHeight: 22 }]}>{signo}</Text>
    </Pressable>
  );
  return (
    <View style={estilosPedido.contador}>
      {boton('−', -1, valor <= 1 && min === 0 ? `Quitar ${nombre}` : `Uno menos de ${nombre}`, valor <= min)}
      <Text aria-live="polite" style={[tipo.cuerpoL, { color: tinta, minWidth: 24, textAlign: 'center' }]}>{valor}</Text>
      {boton('+', 1, `Uno más de ${nombre}`, valor >= max)}
    </View>
  );
}

const estilosPedido = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: espacio[2] + 2, paddingVertical: espacio[1], borderRadius: radio.pill },
  precio: {
    alignSelf: 'flex-start',
    paddingHorizontal: espacio[2],
    paddingVertical: espacio[1],
    borderRadius: radio.sm,
    backgroundColor: color.cereza,
  },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    minHeight: 52,
    paddingHorizontal: espacio[3],
    borderRadius: radio.sm,
    borderWidth: 1,
    borderColor: 'rgba(74,44,29,0.25)',
  },
  opcionElegida: { borderColor: color.espresso, borderWidth: 2 },
  marca: { width: 24, height: 24, borderWidth: 2, borderColor: color.tostado, alignItems: 'center', justifyContent: 'center' },
  marcaElegida: { borderColor: color.espresso },
  marcaPunto: { width: 10, height: 10, backgroundColor: color.espresso },
  focoClaro: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espresso, outlineOffset: 3 } as object,
  contador: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  contadorBoton: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
