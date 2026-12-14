import { StyleSheet, Text, View } from 'react-native';
import { formatoHora, type Llegada } from '@/lib/api';
import { color, espacio, radio, tipo } from '@/tema';

export const textoRango = (llegada: Llegada | null) =>
  llegada ? `entre ${formatoHora(llegada.desde)} y ${formatoHora(llegada.hasta)}` : '';

// Qué le decimos al cliente sobre su entrega. La hora nunca es exacta, por eso es un rango.
export function textoLlegada({
  progreso,
  esProxima,
  parada,
  llegada,
}: {
  progreso: number;
  esProxima: boolean;
  parada: number | null;
  llegada: Llegada | null;
}) {
  if (esProxima && progreso >= 1) return 'Llegó a destino';
  if (!esProxima && parada && parada > 1) {
    return `Sos la ${parada}.ª entrega${llegada ? ` · llega ${textoRango(llegada)}` : ''}`;
  }
  if (progreso >= 0.85) return 'Está llegando';
  return llegada ? `Llega ${textoRango(llegada)}` : 'En camino';
}

// Barra de avance del viaje, con el texto al lado (no depende solo del color)
export function BarraViaje({ progreso, texto }: { progreso: number; texto: string }) {
  const porcentaje = Math.round(progreso * 100);
  return (
    <View style={{ gap: espacio[1] }}>
      <View
        style={estilos.fondo}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
        aria-label="Avance del viaje"
      >
        <View style={[estilos.relleno, { width: `${porcentaje}%` }]} />
      </View>
      <Text style={[tipo.chico, { color: color.textoSuave }]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { height: 8, borderRadius: radio.pill, backgroundColor: color.espresso, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: radio.pill, backgroundColor: color.exito },
});
