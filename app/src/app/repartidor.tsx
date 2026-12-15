import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarraViaje, textoRango } from '@/componentes/barra-viaje';
import { Estrellas } from '@/componentes/calificar';
import { MapaEnvio } from '@/componentes/mapa-envio';
import { Acento, Boton, Campo, MensajeError, Pantalla, Titulo, Vacio } from '@/componentes/ui';
import { api, formatoPrecio, metrosEntre, type ParadaViaje, type Punto, type Recorrido } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { useViaje } from '@/lib/use-viaje';
import { color, espacio, radio, tipo } from '@/tema';

type PedidoRepartidor = {
  id: number;
  estado: 'EN_PREPARACION' | 'LISTO' | 'EN_CAMINO' | 'ENTREGADO' | 'CANCELADO';
  direccion: string | null;
  notas: string | null;
  total: number;
  medioPago: 'EFECTIVO' | 'MERCADO_PAGO';
  cliente: { nombre: string; telefono: string | null };
  items: { id: number; cantidad: number; producto: { nombre: string } }[];
};

type Viaje = Recorrido & { id: number; metrosParaEntregar: number; paradas: ParadaViaje[]; pedidos: PedidoRepartidor[] };
type Nota = { promedio: number | null; cantidad: number; comentarios: { id: number; estrellas: number; comentario: string }[] };
type Datos = { calificacion: Nota; viaje: Viaje | null; esperando: PedidoRepartidor[]; maxPedidosPorViaje: number };

export default function Repartidor() {
  const { usuario, token, salir } = useSesion();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setDatos(await api<Datos>('/api/repartidor/pedidos', { token }));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos cargar tus pedidos.');
    }
  }, [token]);

  // Consulta cada 8 segundos, así aparecen solos los pedidos que asigna el local
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let activo = true;
    const tick = () => {
      api<Datos>('/api/repartidor/pedidos', { token })
        .then((d) => activo && (setDatos(d), setError('')))
        .catch((e) => activo && setError(e instanceof Error ? e.message : 'No pudimos cargar tus pedidos.'))
        .finally(() => {
          if (activo) timer = setTimeout(tick, 8000);
        });
    };
    tick();
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [token]);

  async function accion(clave: string, ruta: string) {
    setOcupado(clave);
    setError('');
    try {
      await api(ruta, { method: 'POST', token });
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos hacer el cambio. Probá de nuevo.');
    } finally {
      setOcupado(null);
    }
  }

  const listos = datos?.esperando.filter((p) => p.estado === 'LISTO') ?? [];
  const salen = Math.min(listos.length, datos?.maxPedidosPorViaje ?? 3);
  const vacio = datos && !datos.viaje && datos.esperando.length === 0;

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>Mis pedidos</Titulo>
          <Acento>Buen turno, {usuario?.nombre.split(' ')[0]}.</Acento>
        </View>
        <Boton texto="Salir" variante="quieto" onPress={salir} />
      </View>

      {error ? <MensajeError>{error}</MensajeError> : null}
      {!datos && !error ? <Text style={[tipo.chico, { color: color.textoSuave }]}>Cargando…</Text> : null}

      {datos ? <MiCalificacion nota={datos.calificacion} /> : null}

      {datos && !vacio && (
        <ScrollView contentContainerStyle={{ gap: espacio[4], paddingBottom: espacio[6] }} showsVerticalScrollIndicator={false}>
          {datos.viaje ? (
            <ViajeEnCurso
              viaje={datos.viaje}
              ocupado={ocupado}
              onSimular={() => accion('simular', `/api/repartidor/viajes/${datos.viaje!.id}/simular`)}
              onEntregar={async (id, codigo) => {
                await api(`/api/repartidor/pedidos/${id}/entregar`, { method: 'POST', token, body: { codigo } });
                await cargar();
              }}
            />
          ) : null}

          {datos.esperando.length > 0 && (
            <View style={{ gap: espacio[3] }}>
              <Text style={[tipo.subtitulo, { color: color.crema }]}>
                {datos.viaje ? 'Para la próxima salida' : 'Para salir'}
              </Text>
              {datos.esperando.map((p) => (
                <View key={p.id} style={estilos.tarjeta}>
                  <View style={estilos.cabeza}>
                    <Text style={[tipo.cuerpoL, { color: color.crema }]}>#{p.id}</Text>
                    <Text style={[tipo.etiqueta, { color: p.estado === 'LISTO' ? color.exito : color.textoSuave }]}>
                      {p.estado === 'LISTO' ? 'Listo para retirar' : 'Lo están preparando'}
                    </Text>
                  </View>
                  <DatosPedido pedido={p} />
                </View>
              ))}
              {datos.viaje ? (
                <Text style={[tipo.chico, { color: color.textoSuave }]}>Salís con estos cuando termines las entregas de ahora.</Text>
              ) : salen > 0 ? (
                <Boton
                  texto={salen === 1 ? 'Salí con el pedido' : `Salí con los ${salen} pedidos`}
                  onPress={() => accion('salir', '/api/repartidor/salir')}
                  cargando={ocupado === 'salir'}
                />
              ) : (
                <Text style={[tipo.chico, { color: color.textoSuave }]}>Te avisamos acá cuando estén listos.</Text>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {vacio && (
        <Vacio
          titulo="Todavía no hay pedidos"
          frase="Cuando el local te asigne uno, aparece acá solo."
          accion={<Boton texto="Actualizar" variante="secundario" onPress={cargar} />}
        />
      )}
    </Pantalla>
  );
}

// Promedio y últimos comentarios (sin decir de quién son)
function MiCalificacion({ nota }: { nota: Nota }) {
  const [abierto, setAbierto] = useState(false);
  if (nota.promedio === null) {
    return <Text style={[tipo.chico, { color: color.textoSuave, marginBottom: espacio[3] }]}>Todavía no tenés calificaciones.</Text>;
  }
  return (
    <View style={{ marginBottom: espacio[3], gap: espacio[2] }}>
      <View style={estilos.cabeza}>
        <View style={estilos.fila}>
          <Text style={[tipo.subtitulo, { color: color.crema }]}>{nota.promedio.toLocaleString('es-AR')}</Text>
          <Estrellas valor={nota.promedio} />
          <Text style={[tipo.chico, { color: color.textoSuave }]}>({nota.cantidad})</Text>
        </View>
        {nota.comentarios.length > 0 ? (
          <Boton texto={abierto ? 'Ocultar' : 'Comentarios'} variante="quieto" onPress={() => setAbierto(!abierto)} />
        ) : null}
      </View>
      {abierto
        ? nota.comentarios.map((c) => (
            <Text key={c.id} style={[tipo.chico, { color: color.textoSuave }]}>
              {c.estrellas} de 5 · “{c.comentario}”
            </Text>
          ))
        : null}
    </View>
  );
}

function DatosPedido({ pedido }: { pedido: PedidoRepartidor }) {
  return (
    <>
      <Text style={[tipo.cuerpo, { color: color.crema }]}>{pedido.direccion}</Text>
      <Text style={[tipo.chico, { color: color.textoSuave }]}>
        Para {pedido.cliente.nombre} · {pedido.items.map((i) => `${i.cantidad}× ${i.producto.nombre}`).join(', ')}
      </Text>
      {pedido.notas ? <Text style={[tipo.acento, { color: color.crema, fontSize: 16 }]}>“{pedido.notas}”</Text> : null}
      <Text style={[tipo.chico, { color: pedido.medioPago === 'MERCADO_PAGO' ? color.exito : color.crema }]}>
        {pedido.medioPago === 'MERCADO_PAGO' ? 'Ya está pagado con Mercado Pago: no cobres nada' : `Cobrar en efectivo: ${formatoPrecio(pedido.total)}`}
      </Text>
    </>
  );
}

function abrirEnMapas([lng, lat]: Punto) {
  const url = Platform.select({
    ios: `maps://?daddr=${lat},${lng}`,
    default: `https://www.openstreetmap.org/directions?route=%3B${lat}%2C${lng}`,
  });
  Linking.openURL(url);
}

function ViajeEnCurso({
  viaje,
  ocupado,
  onSimular,
  onEntregar,
}: {
  viaje: Viaje;
  ocupado: string | null;
  onSimular: () => void;
  onEntregar: (pedidoId: number, codigo: string) => Promise<void>;
}) {
  const mov = useViaje(viaje, true);
  // La próxima parada es la primera sin entregar; la moto la espera ahí hasta que toques "Entregado"
  const proxima = viaje.paradas.find((p) => !p.entregado);
  const enLaCasa = proxima && mov.simulando && mov.progresoTotal >= proxima.fraccion - 0.001;
  const texto = !proxima
    ? 'Recorrido terminado'
    : enLaCasa
      ? `Llegaste a la parada ${proxima.numero}: pedí el código para seguir`
      : `Próxima: parada ${proxima.numero}${proxima.llegada ? ` · llega ${textoRango(proxima.llegada)}` : ''}`;

  return (
    <View style={[estilos.tarjeta, { gap: espacio[3] }]}>
      <View style={estilos.cabeza}>
        <Text style={[tipo.subtitulo, { color: color.crema }]}>En camino</Text>
        <Text style={[tipo.etiqueta, { color: color.textoSuave }]}>
          {viaje.paradas.length === 1 ? '1 parada' : `${viaje.paradas.length} paradas`}
        </Text>
      </View>
      <MapaEnvio recorrido={viaje} paradas={viaje.paradas} posicion={mov.posicion} alto={240} />
      <BarraViaje progreso={mov.progresoTotal} texto={texto} />
      {!mov.simulando && (
        <Boton texto="Simular viaje" variante="secundario" onPress={onSimular} cargando={ocupado === 'simular'} />
      )}

      {viaje.paradas.map((parada) => {
        const pedido = viaje.pedidos.find((p) => p.id === parada.pedidoId);
        if (!pedido) return null;
        // "Entregado" se habilita al llegar. El servidor lo vuelve a comprobar con su propio cálculo.
        const llego =
          mov.simulando &&
          (mov.progresoTotal >= parada.fraccion ||
            (mov.posicion !== null && metrosEntre(mov.posicion, parada.punto) <= viaje.metrosParaEntregar));
        return (
          <View key={parada.pedidoId} style={[estilos.parada, parada.entregado && { opacity: 0.6 }]}>
            <View style={estilos.cabeza}>
              <View style={estilos.fila}>
                <View style={[estilos.numero, parada.entregado && { backgroundColor: color.exito }]}>
                  <Text style={[tipo.etiqueta, { color: parada.entregado ? color.espresso : color.crema }]}>
                    {parada.entregado ? '✓' : parada.numero}
                  </Text>
                </View>
                <Text style={[tipo.cuerpoL, { color: color.crema }]}>#{pedido.id}</Text>
              </View>
              <Text style={[tipo.etiqueta, { color: parada.entregado ? color.exito : color.textoSuave }]}>
                {parada.entregado ? 'Entregado' : parada.llegada ? textoRango(parada.llegada) : ''}
              </Text>
            </View>
            <DatosPedido pedido={pedido} />
            {!parada.entregado && (
              <View style={{ gap: espacio[2] }}>
                {llego ? (
                  <Entregar onEntregar={(codigo) => onEntregar(pedido.id, codigo)} />
                ) : (
                  <>
                    <Boton texto="Entregado" onPress={() => {}} deshabilitado />
                    <Text style={[tipo.chico, { color: color.textoSuave }]}>
                      {mov.simulando ? 'Se habilita cuando llegues a la dirección.' : 'Tocá "Simular viaje": se habilita cuando llegues a la dirección.'}
                    </Text>
                  </>
                )}
                <Boton texto="Abrir en el mapa del celular" variante="quieto" onPress={() => abrirEnMapas(parada.punto)} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

// En la puerta: el cliente dice su código de 4 números y el servidor lo comprueba
function Entregar({ onEntregar }: { onEntregar: (codigo: string) => Promise<void> }) {
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    if (codigo.length !== 4) {
      setError('Pedile al cliente el código de 4 números.');
      return;
    }
    setError('');
    setEnviando(true);
    try {
      await onEntregar(codigo);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos marcarlo como entregado. Probá de nuevo.');
      setCodigo('');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View style={{ gap: espacio[2] }}>
      <Campo
        etiqueta="Código del cliente"
        value={codigo}
        onChangeText={(t) => setCodigo(t.replace(/\D/g, '').slice(0, 4))}
        onSubmitEditing={enviar}
        inputMode="numeric"
        autoComplete="off"
        placeholder="4 números"
        error={error}
        style={{ backgroundColor: color.espresso }}
      />
      {error ? <MensajeError>{error}</MensajeError> : null}
      <Boton texto="Entregado" onPress={enviar} cargando={enviando} />
      <Text style={[tipo.chico, { color: color.textoSuave }]}>¿No atiende o no tiene el código? Llamá al local: lo cierran desde el panel.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[4] },
  tarjeta: { backgroundColor: color.tostado, borderRadius: radio.md, padding: espacio[3], gap: espacio[2] },
  parada: { borderTopWidth: 1, borderTopColor: color.espresso, paddingTop: espacio[3], gap: espacio[2] },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[2] },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  numero: { width: 28, height: 28, borderRadius: 14, backgroundColor: color.cereza, alignItems: 'center', justifyContent: 'center' },
});
