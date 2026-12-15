import { RUTA_CARTA } from '@/lib/rutas';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarraViaje, textoLlegada } from '@/componentes/barra-viaje';
import { Calificar } from '@/componentes/calificar';
import { MapaEnvio } from '@/componentes/mapa-envio';
import { Acento, Boton, EstadoBadge, MensajeError, Pantalla, Titulo } from '@/componentes/ui';
import { api, formatoFecha, formatoPrecio, type Pedido } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { useViaje } from '@/lib/use-viaje';
import { color, espacio, radio, tipo } from '@/tema';

// Detalle de un pedido. Si viene de confirmarlo (nuevo=1), muestra el "¡Listo!"
export default function DetallePedido() {
  const { id, nuevo } = useLocalSearchParams<{ id: string; nuevo?: string }>();
  const { token } = useSesion();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [error, setError] = useState('');

  // Mientras el pedido no termine, se consulta cada 8 segundos para mostrar el estado al día
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let activo = true;
    const consultar = () => {
      api<{ pedido: Pedido }>(`/api/pedidos/${encodeURIComponent(id)}`, { token })
        .then((d) => {
          if (!activo) return;
          setPedido(d.pedido);
          setError('');
          if (!['ENTREGADO', 'CANCELADO'].includes(d.pedido.estado)) timer = setTimeout(consultar, 8000);
        })
        .catch((e) => {
          if (!activo) return;
          setError(e instanceof Error ? e.message : 'No pudimos cargar el pedido.');
          timer = setTimeout(consultar, 15000);
        });
    };
    consultar();
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [id, token]);

  // El saludo dura hasta que el local lo confirma: después va el número de pedido
  const esNuevo = nuevo === '1' && (!pedido || pedido.estado === 'RECIBIDO');
  const esperandoPago = pedido?.estado === 'RECIBIDO' && pedido.estadoPago === 'PENDIENTE';
  const pagoAprobado = pedido?.medioPago === 'MERCADO_PAGO' && pedido.estadoPago === 'APROBADO';

  function irAPagar() {
    if (!pedido?.urlPago) return;
    if (Platform.OS === 'web') window.location.assign(pedido.urlPago);
    else Linking.openURL(pedido.urlPago);
  }
  const enCamino = pedido?.estado === 'EN_CAMINO';
  const viaje = useViaje(pedido?.seguimiento, enCamino);
  const mostrarMapa = pedido?.seguimiento && ['EN_CAMINO', 'ENTREGADO'].includes(pedido.estado);

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>{esNuevo ? '¡Pedido enviado!' : `Pedido #${id}`}</Titulo>
          <Acento>{esNuevo ? 'Ya lo estamos mirando en la barra.' : pedido ? formatoFecha(pedido.creadoEn) : ' '}</Acento>
        </View>
      </View>

      {error ? <MensajeError>{error}</MensajeError> : null}
      {!pedido && !error ? <Text style={[tipo.chico, { color: color.textoSuave }]}>Cargando…</Text> : null}

      {pedido && (
        <ScrollView contentContainerStyle={{ gap: espacio[4], paddingBottom: espacio[6] }} showsVerticalScrollIndicator={false}>
          {esperandoPago ? (
            <View style={estilos.aviso} role="status">
              <Text style={[tipo.cuerpoL, { color: color.crema }]}>Falta el pago</Text>
              <Text style={[tipo.chico, { color: color.textoSuave }]}>
                Cuando Mercado Pago lo apruebe, el local recibe tu pedido. Si ya pagaste, esperá unos segundos: se actualiza solo.
              </Text>
              {pedido.urlPago ? <Boton texto="Pagar con Mercado Pago" onPress={irAPagar} /> : null}
            </View>
          ) : null}
          {pagoAprobado && pedido.estado === 'RECIBIDO' ? (
            <Text role="status" style={[tipo.cuerpo, { color: color.exito }]}>
              ¡Pago aprobado! Ya le llegó tu pedido al local.
            </Text>
          ) : null}
          {mostrarMapa && pedido.seguimiento ? (
            <View style={{ gap: espacio[2] }}>
              <MapaEnvio
                recorrido={{ ...pedido.seguimiento, ruta: viaje.esProxima ? pedido.seguimiento.ruta : null }}
                destino={pedido.seguimiento.destino}
                posicion={viaje.posicion}
                alto={240}
              />
              {enCamino ? (
                <BarraViaje
                  progreso={viaje.esProxima ? viaje.progreso : 0}
                  texto={textoLlegada({
                    progreso: viaje.progreso,
                    esProxima: viaje.esProxima,
                    parada: pedido.seguimiento.parada,
                    llegada: pedido.seguimiento.llegada,
                  })}
                />
              ) : null}
              {enCamino && !viaje.esProxima ? (
                <Text style={[tipo.chico, { color: color.textoSuave }]}>
                  El repartidor está entregando otro pedido antes del tuyo. Vas a ver la moto cuando salga para tu casa.
                </Text>
              ) : null}
            </View>
          ) : null}
          {pedido.codigoEntrega && !esperandoPago && !['ENTREGADO', 'CANCELADO'].includes(pedido.estado) ? (
            <View style={estilos.codigo}>
              <View style={{ flex: 1 }}>
                <Text style={[tipo.cuerpoL, { color: color.crema }]}>Código de entrega</Text>
                <Text style={[tipo.chico, { color: color.textoSuave }]}>Decíselo al repartidor recién cuando tengas el pedido en la mano.</Text>
              </View>
              <Text aria-label={pedido.codigoEntrega.split('').join(' ')} style={[tipo.titulo, { color: color.crema, letterSpacing: 4 }]}>
                {pedido.codigoEntrega}
              </Text>
            </View>
          ) : null}
          {pedido.estado === 'ENTREGADO' && pedido.tipoEntrega === 'ENVIO' && pedido.repartidor ? (
            <Calificar
              pedidoId={pedido.id}
              repartidor={pedido.repartidor.nombre.split(' ')[0]}
              calificacion={pedido.calificacion}
              onCalificado={(calificacion) => setPedido({ ...pedido, calificacion })}
            />
          ) : null}
          <View style={estilos.ticket}>
            <View style={estilos.ticketCabeza}>
              <Text style={[tipo.subtitulo, { color: color.espresso }]}>#{pedido.id}</Text>
              <EstadoBadge estado={pedido.estado} tipoEntrega={pedido.tipoEntrega} estadoPago={pedido.estadoPago} />
            </View>
            <Text style={[tipo.chico, { color: color.textoSuaveClaro }]}>
              {pedido.tipoEntrega === 'ENVIO' ? `Envío a ${pedido.direccion}` : 'Retiro en el local'} ·{' '}
              {pedido.medioPago === 'MERCADO_PAGO' ? (pagoAprobado ? 'Pagado con Mercado Pago' : 'Mercado Pago') : pedido.total === 0 ? 'Invita la casa' : 'Efectivo'}
            </Text>

            <View style={estilos.items}>
              {pedido.items.map((it) => (
                <View key={it.id} style={estilos.item}>
                  <Text style={[tipo.cuerpo, { color: color.espresso, width: 32 }]}>{it.cantidad}×</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[tipo.cuerpo, { color: color.espresso }]}>{it.producto.nombre}</Text>
                    {it.opciones.length > 0 && (
                      <Text style={[tipo.chico, { color: color.textoSuaveClaro }]}>{it.opciones.join(' · ')}</Text>
                    )}
                  </View>
                  <Text style={[tipo.cuerpo, { color: color.espresso }]}>{formatoPrecio(it.precioUnitario * it.cantidad)}</Text>
                </View>
              ))}
            </View>

            {pedido.costoEnvio > 0 && (
              <View style={estilos.linea}>
                <Text style={[tipo.cuerpo, { color: color.textoSuaveClaro }]}>Envío</Text>
                <Text style={[tipo.cuerpo, { color: color.espresso }]}>{formatoPrecio(pedido.costoEnvio)}</Text>
              </View>
            )}
            {pedido.descuento > 0 && (
              <View style={estilos.linea}>
                <Text style={[tipo.cuerpo, { color: color.textoSuaveClaro }]}>Café gratis</Text>
                <Text style={[tipo.cuerpo, { color: color.cereza }]}>- {formatoPrecio(pedido.descuento)}</Text>
              </View>
            )}
            <View style={[estilos.linea, estilos.total]}>
              <Text style={[tipo.cuerpoL, { color: color.espresso }]}>Total</Text>
              <Text style={[tipo.cuerpoL, { color: color.espresso }]}>{formatoPrecio(pedido.total)}</Text>
            </View>
            {pedido.notas ? <Text style={[tipo.chico, { color: color.textoSuaveClaro }]}>Notas: {pedido.notas}</Text> : null}
          </View>

          <Text style={[tipo.chico, { color: color.textoSuave }]}>
            {pedido.tipoEntrega === 'ENVIO' && !mostrarMapa
              ? 'El estado se actualiza solo. Cuando el repartidor salga, vas a ver la moto en el mapa.'
              : 'El estado se actualiza solo.'}
          </Text>
          <Boton texto="Volver a la carta" onPress={() => router.dismissTo(RUTA_CARTA)} />
          <Boton texto="Ver mis pedidos" variante="secundario" onPress={() => router.replace('/cliente/pedidos')} />
        </ScrollView>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  encabezado: { paddingTop: espacio[4], paddingBottom: espacio[4] },
  aviso: { backgroundColor: color.tostado, borderRadius: radio.md, padding: espacio[4], gap: espacio[2], borderLeftWidth: 4, borderLeftColor: color.aviso },
  codigo: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], backgroundColor: color.tostado, borderRadius: radio.md, padding: espacio[3] },
  // El "ticket" es una hoja crema, como el papel del pedido
  ticket: { backgroundColor: color.crema, borderRadius: radio.md, padding: espacio[4], gap: espacio[2] },
  ticketCabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  items: { marginTop: espacio[2], paddingTop: espacio[2], borderTopWidth: 1, borderTopColor: 'rgba(74,44,29,0.2)', gap: espacio[2] },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[2] },
  linea: { flexDirection: 'row', justifyContent: 'space-between' },
  total: { paddingTop: espacio[2], borderTopWidth: 1, borderTopColor: 'rgba(74,44,29,0.2)' },
});
