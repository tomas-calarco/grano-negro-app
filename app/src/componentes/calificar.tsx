import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton, Campo, MensajeError } from '@/componentes/ui';
import { api, type Calificacion } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { conEspacio } from '@/lib/teclado';
import { color, espacio, radio, tipo } from '@/tema';

const PALABRAS = ['', 'Mala', 'Regular', 'Bien', 'Muy buena', 'Excelente'];

export function Estrellas({ valor, tamano = 18 }: { valor: number; tamano?: number }) {
  const n = Math.round(valor);
  return (
    <Text role="img" aria-label={`${valor} de 5 estrellas`} style={{ fontSize: tamano, lineHeight: tamano * 1.3, color: color.aviso }}>
      {'★'.repeat(n)}
      <Text style={{ color: color.textoSuave }}>{'☆'.repeat(5 - n)}</Text>
    </Text>
  );
}

type Props = {
  pedidoId: number;
  repartidor: string;
  calificacion: Calificacion | null;
  onCalificado: (c: Calificacion) => void;
};

// Calificar al repartidor después de la entrega: una sola vez por pedido
export function Calificar({ pedidoId, repartidor, calificacion, onCalificado }: Props) {
  const { token } = useSesion();
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (calificacion) {
    return (
      <View style={estilos.caja} role="status">
        <Text style={[tipo.cuerpoL, { color: color.crema }]}>Calificaste a {repartidor}</Text>
        <Estrellas valor={calificacion.estrellas} tamano={24} />
        {calificacion.comentario ? <Text style={[tipo.chico, { color: color.textoSuave }]}>“{calificacion.comentario}”</Text> : null}
      </View>
    );
  }

  async function enviar() {
    if (!estrellas) {
      setError('Elegí de 1 a 5 estrellas.');
      return;
    }
    setError('');
    setEnviando(true);
    try {
      const d = await api<{ calificacion: Calificacion }>(`/api/pedidos/${pedidoId}/calificar`, {
        method: 'POST',
        token,
        body: { estrellas, comentario: comentario.trim() || undefined },
      });
      onCalificado(d.calificacion);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar tu calificación.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View style={estilos.caja}>
      <Text style={[tipo.cuerpoL, { color: color.crema }]}>¿Cómo fue la entrega de {repartidor}?</Text>
      <View style={estilos.estrellas} role="radiogroup" aria-label="Estrellas">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            role="radio"
            aria-checked={estrellas === n}
            aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}: ${PALABRAS[n]}`}
            onPress={() => setEstrellas(n)}
            {...conEspacio(() => setEstrellas(n))}
            style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.estrella, focused && estilos.foco]}
          >
            <Text style={{ fontSize: 34, lineHeight: 42, color: n <= estrellas ? color.aviso : color.textoSuave }}>
              {n <= estrellas ? '★' : '☆'}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={[tipo.chico, { color: color.textoSuave }]}>{PALABRAS[estrellas] || 'Tocá una estrella.'}</Text>
      {estrellas > 0 ? (
        <Campo
          etiqueta="Comentario (opcional)"
          value={comentario}
          onChangeText={setComentario}
          maxLength={300}
          placeholder="Ej.: llegó rápido y caliente"
        />
      ) : null}
      {error ? <MensajeError>{error}</MensajeError> : null}
      <Boton texto="Enviar calificación" variante="secundario" onPress={enviar} cargando={enviando} />
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { borderWidth: 1, borderColor: color.tostado, borderRadius: radio.md, padding: espacio[3], gap: espacio[2] },
  estrellas: { flexDirection: 'row', gap: espacio[1] },
  estrella: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radio.sm },
  foco: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espuma } as object,
});
