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
  cargando?: boolean;
  deshabilitado?: boolean;
};

export function Boton({ texto, onPress, variante = 'primario', cargando, deshabilitado }: BotonProps) {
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
        inactivo && estilos.botonInactivo,
        pressed && !inactivo && estilos.botonPresionado,
        focused && estilos.foco,
      ]}
    >
      <Text
        style={[
          estilos.botonTexto,
          variante !== 'primario' && { color: variante === 'quieto' ? color.caramelo : color.crema },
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
        style={[estilos.input, enfocado && estilos.inputFoco, Boolean(error) && estilos.inputError]}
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
