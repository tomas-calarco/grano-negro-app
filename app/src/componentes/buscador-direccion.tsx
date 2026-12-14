import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Mapa } from '@/componentes/mapa/mapa';
import { Campo, MensajeError } from '@/componentes/ui';
import { api } from '@/lib/api';
import { color, espacio, radio, tipo } from '@/tema';

type Resultado = { texto: string; lat: number; lng: number; conNumero: boolean };

// Dirección + pin conectados: lo que escribís mueve el mapa, y mover el pin actualiza la dirección.
// Las búsquedas las hace el servidor (Photon, datos de OpenStreetMap).
export function BuscadorDireccion({
  token,
  local,
  radioEnvioKm,
  direccion,
  pin,
  error,
  onDireccion,
  onPin,
}: {
  token: string | null;
  local: { lat: number; lng: number };
  radioEnvioKm: number | null;
  direccion: string;
  pin: [number, number] | null;
  error: string;
  // coincide: true si el texto salió del mapa o de una sugerencia (coincide con el pin)
  onDireccion: (texto: string, coincide: boolean) => void;
  onPin: (punto: [number, number]) => void;
}) {
  // Lo que el cliente escribió (solo eso dispara sugerencias, no la dirección que viene del pin)
  const [busqueda, setBusqueda] = useState('');
  const [sugerencias, setSugerencias] = useState<Resultado[]>([]);
  const [aviso, setAviso] = useState('');
  // Cada vez que cambia, el mapa se centra en el pin (al elegir una sugerencia)
  const [centrar, setCentrar] = useState(0);

  // Espera a que deje de escribir medio segundo antes de buscar
  useEffect(() => {
    if (busqueda.trim().length < 3) return;
    let vigente = true;
    const timer = setTimeout(() => {
      api<{ resultados: Resultado[] }>(`/api/geo/buscar?q=${encodeURIComponent(busqueda.trim())}`, { token })
        .then((d) => {
          if (!vigente) return;
          setSugerencias(d.resultados);
          setAviso(d.resultados.length ? '' : 'No encontramos esa dirección cerca del local. Marcala en el mapa.');
        })
        .catch((e) => vigente && setAviso(e instanceof Error ? e.message : 'El buscador no responde. Marcá tu casa en el mapa.'));
    }, 500);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [busqueda, token]);

  function escribir(texto: string) {
    onDireccion(texto, false);
    setBusqueda(texto);
    if (texto.trim().length < 3) setSugerencias([]);
  }

  function elegir(r: Resultado) {
    onDireccion(r.texto, true);
    onPin([r.lng, r.lat]);
    setSugerencias([]);
    setBusqueda('');
    setCentrar((n) => n + 1);
    setAviso(r.conNumero ? '' : 'Esa sugerencia no tiene número: acomodá el pin en tu puerta.');
  }

  async function moverPin(p: [number, number]) {
    onPin(p);
    setSugerencias([]);
    setBusqueda('');
    try {
      const { resultado } = await api<{ resultado: Resultado | null }>(`/api/geo/inversa?lat=${p[1]}&lng=${p[0]}`, { token });
      if (resultado?.texto) {
        onDireccion(resultado.texto, true);
        setAviso('');
      } else {
        onDireccion(direccion, true);
      }
    } catch {
      // Sin buscador no se puede comparar: vale lo que escribió
      onDireccion(direccion, true);
      setAviso('No pudimos leer la dirección de ese punto. Escribila a mano.');
    }
  }

  return (
    <View style={{ gap: espacio[2] }}>
      <Campo
        etiqueta="Dirección de entrega"
        value={direccion}
        onChangeText={escribir}
        placeholder="Calle y número"
        autoComplete="street-address"
        textContentType="fullStreetAddress"
        maxLength={200}
        error={error || undefined}
      />
      {sugerencias.length > 0 && (
        <View style={estilos.lista} aria-label="Direcciones sugeridas">
          {sugerencias.map((r) => (
            <Pressable
              key={r.texto}
              role="button"
              accessibilityLabel={`Usar ${r.texto}`}
              onPress={() => elegir(r)}
              style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
                estilos.sugerencia,
                (pressed || focused) && { backgroundColor: color.espresso },
              ]}
            >
              <Text style={[tipo.cuerpo, { color: color.crema }]}>{r.texto}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text style={[tipo.etiqueta, { color: color.crema, marginTop: espacio[1] }]}>Confirmá el punto en el mapa</Text>
      <Mapa
        alto={240}
        etiqueta="Mapa para marcar la dirección de entrega. Tocá el mapa o arrastrá el pin."
        local={[local.lng, local.lat]}
        destino={pin}
        ruta={null}
        moto={null}
        elegible
        centrar={centrar}
        onElegir={moverPin}
      />
      <Text style={[tipo.chico, { color: color.textoSuave }]}>
        {pin ? 'Si el pin no quedó justo en tu puerta, arrastralo: la dirección se actualiza sola.' : 'Elegí una dirección sugerida o tocá el mapa.'}
        {radioEnvioKm ? ` Llegamos hasta ${radioEnvioKm} km del local.` : ''}
      </Text>
      {aviso ? <Text style={[tipo.chico, { color: color.aviso }]}>{aviso}</Text> : null}
      {error ? <MensajeError>{error}</MensajeError> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { borderRadius: radio.md, backgroundColor: color.tostado, overflow: 'hidden' },
  sugerencia: { minHeight: 48, justifyContent: 'center', paddingHorizontal: espacio[3], paddingVertical: espacio[2], borderBottomWidth: 1, borderBottomColor: color.espresso },
});
