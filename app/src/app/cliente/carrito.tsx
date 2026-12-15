import { RUTA_CARTA } from '@/lib/rutas';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BuscadorDireccion } from '@/componentes/buscador-direccion';
import { Acento, Boton, Campo, Contador, MensajeError, Pantalla, Titulo, Vacio } from '@/componentes/ui';
import { api, formatoPrecio, type Pedido } from '@/lib/api';
import { activarAvisos } from '@/lib/avisos';
import { useCarrito } from '@/lib/carrito';
import { useCarta } from '@/lib/carta';
import { useSesion } from '@/lib/sesion';
import { textoGratis, useTarjeta } from '@/lib/use-tarjeta';
import { conEspacio } from '@/lib/teclado';
import { color, espacio, fuente, radio, tipo } from '@/tema';

type Entrega = 'RETIRO' | 'ENVIO';

export default function Carrito() {
  const { token } = useSesion();
  const { categorias, costoEnvio, local, radioEnvioKm, mercadoPago } = useCarta();
  const [medioPago, setMedioPago] = useState<'EFECTIVO' | 'MERCADO_PAGO'>('EFECTIVO');
  const { items, subtotal, cambiarCantidad, vaciar } = useCarrito();
  const [entrega, setEntrega] = useState<Entrega>('RETIRO');
  const [direccion, setDireccion] = useState('');
  // Si la dirección escrita coincide con el pin (salió de una sugerencia o del mapa)
  const [coincide, setCoincide] = useState(false);
  // Pin del mapa: dónde está la casa del cliente [lng, lat]
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [entreCalles, setEntreCalles] = useState('');
  const [piso, setPiso] = useState('');
  const [depto, setDepto] = useState('');
  const [errorEntre, setErrorEntre] = useState('');
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');
  const [errorDireccion, setErrorDireccion] = useState('');
  const [enviando, setEnviando] = useState(false);

  const envio = entrega === 'ENVIO' ? (costoEnvio ?? 0) : 0;
  // Café gratis de la tarjeta de sellos: el servidor descuenta el café más caro; acá se muestra lo mismo
  const { tarjeta } = useTarjeta();
  const [quiereGratis, setQuiereGratis] = useState(false);
  const idsCafe = new Set(categorias?.filter((c) => c.sumaSello).flatMap((c) => c.productos.map((p) => p.id)));
  const masCaro = Math.max(0, ...items.filter((i) => idsCafe.has(i.producto.id)).map((i) => i.precioUnitario));
  const usarGratis = quiereGratis && masCaro > 0 && (tarjeta?.gratis ?? 0) > 0;
  const descuento = usarGratis ? masCaro : 0;
  const total = subtotal + envio - descuento;
  const conMercadoPago = medioPago === 'MERCADO_PAGO' && total > 0;

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace(RUTA_CARTA);
  }

  async function confirmar() {
    setError('');
    setErrorDireccion('');
    setErrorEntre('');
    if (entrega === 'ENVIO' && direccion.trim().length < 5) {
      setErrorDireccion('Escribí la dirección de entrega.');
      return;
    }
    if (entrega === 'ENVIO' && !pin) {
      setErrorDireccion('Elegí una dirección sugerida o tocá el mapa para marcar dónde te lo llevamos.');
      return;
    }
    if (entrega === 'ENVIO' && !coincide) {
      setErrorDireccion('La dirección no coincide con el pin: elegí una de las sugeridas o mové el pin hasta tu casa.');
      return;
    }
    if (entrega === 'ENVIO' && entreCalles.trim().length < 5) {
      setErrorEntre('Contanos entre qué calles está.');
      return;
    }
    setEnviando(true);
    try {
      // Solo se mandan productos, cantidades y opciones: el precio lo calcula el servidor
      const { pedido, urlPago } = await api<{ pedido: Pedido; urlPago?: string }>('/api/pedidos', {
        method: 'POST',
        token,
        body: {
          tipoEntrega: entrega,
          medioPago: conMercadoPago ? 'MERCADO_PAGO' : 'EFECTIVO',
          usarCafeGratis: usarGratis || undefined,
          direccion: entrega === 'ENVIO' ? direccion.trim() : undefined,
          entreCalles: entrega === 'ENVIO' ? entreCalles.trim() : undefined,
          piso: entrega === 'ENVIO' ? piso.trim() || undefined : undefined,
          depto: entrega === 'ENVIO' ? depto.trim() || undefined : undefined,
          lat: entrega === 'ENVIO' ? pin?.[1] : undefined,
          lng: entrega === 'ENVIO' ? pin?.[0] : undefined,
          notas: notas.trim() || undefined,
          items: items.map((i) => ({ productoId: i.producto.id, cantidad: i.cantidad, opciones: i.opciones.map((o) => o.id) })),
        },
      });
      vaciar();
      // Es el momento de pedir permiso: el aviso sirve para saber cuándo sale el envío
      if (entrega === 'ENVIO') activarAvisos(token);
      if (urlPago) {
        // A pagar en Mercado Pago. Al volver, el detalle del pedido confirma el pago con el servidor.
        if (Platform.OS === 'web') {
          window.location.assign(urlPago);
          return;
        }
        router.replace({ pathname: '/cliente/pedido/[id]', params: { id: String(pedido.id) } });
        Linking.openURL(urlPago);
        return;
      }
      router.replace({ pathname: '/cliente/pedido/[id]', params: { id: String(pedido.id), nuevo: '1' } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos mandar el pedido. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <View style={{ flex: 1 }}>
          <Titulo>Tu pedido</Titulo>
          <Acento>Revisalo antes de confirmar.</Acento>
        </View>
        <Boton texto="Volver" variante="quieto" onPress={volver} />
      </View>

      {items.length === 0 ? (
        <Vacio
          titulo="El carrito está vacío"
          frase="Elegí algo de la carta y aparece acá."
          accion={<Boton texto="Ver la carta" onPress={volver} />}
        />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ paddingBottom: espacio[6], gap: espacio[5] }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View>
              {items.map((item, i) => (
                <View key={item.clave} style={[estilos.item, i > 0 && estilos.itemBorde]}>
                  <View style={{ flex: 1, gap: espacio[1] }}>
                    <Text style={[tipo.cuerpoL, { color: color.crema }]}>{item.producto.nombre}</Text>
                    {item.opciones.length > 0 && (
                      <Text style={[tipo.chico, { color: color.textoSuave }]}>{item.opciones.map((o) => o.nombre).join(' · ')}</Text>
                    )}
                    <Text style={[tipo.chico, { color: color.crema }]}>{formatoPrecio(item.precioUnitario * item.cantidad)}</Text>
                  </View>
                  <Contador valor={item.cantidad} min={0} onCambiar={(n) => cambiarCantidad(item.clave, n)} nombre={item.producto.nombre} />
                </View>
              ))}
            </View>

            <View style={{ gap: espacio[3] }}>
              <Text style={[tipo.subtitulo, { color: color.crema }]}>¿Cómo lo querés?</Text>
              <View style={estilos.segmentos} role="radiogroup" aria-label="Forma de entrega">
                {(
                  [
                    ['RETIRO', 'Lo retiro', 'Sin cargo'],
                    ['ENVIO', 'Envío', costoEnvio != null ? `+ ${formatoPrecio(costoEnvio)}` : ''],
                  ] as const
                ).map(([valor, texto, detalle]) => {
                  const activo = entrega === valor;
                  return (
                    <Pressable
                      key={valor}
                      role="radio"
                      aria-checked={activo}
                      onPress={() => setEntrega(valor)}
                      {...conEspacio(() => setEntrega(valor))}
                      style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.segmento, activo && estilos.segmentoActivo, focused && estilos.foco]}
                    >
                      <Text style={[tipo.cuerpo, { fontFamily: fuente.textoBold, color: activo ? color.espresso : color.crema }]}>{texto}</Text>
                      <Text style={[tipo.chico, { color: activo ? color.textoSuaveClaro : color.textoSuave }]}>{detalle}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {entrega === 'ENVIO' ? (
                <View style={{ gap: espacio[2] }}>
                  {local ? (
                    <BuscadorDireccion
                      token={token}
                      local={local}
                      radioEnvioKm={radioEnvioKm}
                      direccion={direccion}
                      pin={pin}
                      error={errorDireccion}
                      onDireccion={(texto, deMapa) => {
                        setDireccion(texto);
                        setCoincide(deMapa);
                        setErrorDireccion('');
                      }}
                      onPin={(p) => {
                        setPin(p);
                        setErrorDireccion('');
                      }}
                    />
                  ) : null}
                  <Campo
                    etiqueta="Entre calles"
                    value={entreCalles}
                    onChangeText={(t) => {
                      setEntreCalles(t);
                      setErrorEntre('');
                    }}
                    maxLength={80}
                    placeholder="Ej.: Gurruchaga y Armenia"
                    error={errorEntre || undefined}
                  />
                  {errorEntre ? <MensajeError>{errorEntre}</MensajeError> : null}
                  <View style={{ flexDirection: 'row', gap: espacio[3] }}>
                    <View style={{ flex: 1 }}>
                      <Campo etiqueta="Piso (opcional)" value={piso} onChangeText={setPiso} maxLength={10} placeholder="Ej.: 3" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Campo etiqueta="Depto (opcional)" value={depto} onChangeText={setDepto} maxLength={10} placeholder="Ej.: B" />
                    </View>
                  </View>
                </View>
              ) : (
                <Text style={[tipo.chico, { color: color.textoSuave }]}>Lo retirás por Calle PLACEHOLDER 1234. Te avisamos cuando esté listo.</Text>
              )}
              <Campo etiqueta="Notas (opcional)" value={notas} onChangeText={setNotas} maxLength={300} placeholder="Ej.: sin azúcar" />
            </View>

            {tarjeta && tarjeta.gratis > 0 ? (
              <Pressable
                role="checkbox"
                aria-checked={usarGratis}
                aria-disabled={masCaro === 0}
                disabled={masCaro === 0}
                onPress={() => setQuiereGratis(!quiereGratis)}
                {...conEspacio(() => setQuiereGratis(!quiereGratis))}
                style={({ focused }: { pressed: boolean; focused?: boolean }) => [
                  estilos.gratis,
                  usarGratis && estilos.segmentoActivo,
                  focused && estilos.foco,
                ]}
              >
                <View style={[estilos.casilla, usarGratis && { backgroundColor: color.cereza, borderColor: color.cereza }]}>
                  {usarGratis ? <Text style={[tipo.chico, { fontFamily: fuente.textoBold, color: color.crema }]}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[tipo.cuerpo, { fontFamily: fuente.textoBold, color: usarGratis ? color.espresso : color.crema }]}>
                    {textoGratis(tarjeta.gratis)}
                  </Text>
                  <Text style={[tipo.chico, { color: usarGratis ? color.textoSuaveClaro : color.textoSuave }]}>
                    {masCaro === 0 ? 'Agregá un café para usarlo.' : usarGratis ? 'Lo usás en este pedido.' : 'Tocá para usarlo en este pedido.'}
                  </Text>
                </View>
              </Pressable>
            ) : null}

            {total === 0 ? (
              <Text style={[tipo.cuerpo, { color: color.textoSuave }]}>No tenés nada que pagar: invita la casa.</Text>
            ) : null}
            <View style={[{ gap: espacio[3] }, total === 0 && { display: 'none' }]}>
              <Text style={[tipo.subtitulo, { color: color.crema }]}>Pago</Text>
              <View style={estilos.segmentos} role="radiogroup" aria-label="Forma de pago">
                {(
                  [
                    ['EFECTIVO', 'Efectivo', entrega === 'ENVIO' ? 'Al recibirlo' : 'Al retirarlo'],
                    ['MERCADO_PAGO', 'Mercado Pago', mercadoPago ? 'Tarjeta o dinero en cuenta' : 'No disponible ahora'],
                  ] as const
                ).map(([valor, texto, detalle]) => {
                  const activo = medioPago === valor;
                  const deshabilitado = valor === 'MERCADO_PAGO' && !mercadoPago;
                  return (
                    <Pressable
                      key={valor}
                      role="radio"
                      aria-checked={activo}
                      aria-disabled={deshabilitado}
                      disabled={deshabilitado}
                      onPress={() => setMedioPago(valor)}
                      {...conEspacio(() => setMedioPago(valor))}
                      style={({ focused }: { pressed: boolean; focused?: boolean }) => [
                        estilos.segmento,
                        activo && estilos.segmentoActivo,
                        focused && estilos.foco,
                        deshabilitado && { opacity: 0.5 },
                      ]}
                    >
                      <Text style={[tipo.cuerpo, { fontFamily: fuente.textoBold, color: activo ? color.espresso : color.crema }]}>{texto}</Text>
                      <Text style={[tipo.chico, { color: activo ? color.textoSuaveClaro : color.textoSuave }]}>{detalle}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {medioPago === 'MERCADO_PAGO' ? (
                <Text style={[tipo.chico, { color: color.textoSuave }]}>
                  Te llevamos a Mercado Pago para pagar. El local recibe tu pedido cuando se aprueba el pago.
                </Text>
              ) : null}
            </View>

            <View style={estilos.totales}>
              <Linea texto="Subtotal" valor={formatoPrecio(subtotal)} />
              {entrega === 'ENVIO' ? <Linea texto="Envío" valor={formatoPrecio(envio)} /> : null}
              {usarGratis ? <Linea texto="Café gratis" valor={`- ${formatoPrecio(descuento)}`} /> : null}
              <Linea texto="Total" valor={formatoPrecio(total)} fuerte />
            </View>

            {error ? <MensajeError>{error}</MensajeError> : null}
            <Boton
              texto={conMercadoPago ? `Pagar ${formatoPrecio(total)} con Mercado Pago` : `Confirmar pedido · ${formatoPrecio(total)}`}
              onPress={confirmar}
              cargando={enviando}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </Pantalla>
  );
}

function Linea({ texto, valor, fuerte }: { texto: string; valor: string; fuerte?: boolean }) {
  const estilo = fuerte ? tipo.cuerpoL : tipo.cuerpo;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={[estilo, { color: fuerte ? color.crema : color.textoSuave }]}>{texto}</Text>
      <Text style={[estilo, { color: color.crema }]}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[3] },
  item: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], paddingVertical: espacio[3] },
  itemBorde: { borderTopWidth: 1, borderTopColor: color.tostado },
  segmentos: { flexDirection: 'row', gap: espacio[2] },
  segmento: {
    flex: 1,
    minHeight: 64,
    paddingHorizontal: espacio[3],
    justifyContent: 'center',
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: color.tostado,
  },
  gratis: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    minHeight: 64,
    paddingHorizontal: espacio[3],
    paddingVertical: espacio[2],
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: color.tostado,
  },
  casilla: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: color.textoSuave, alignItems: 'center', justifyContent: 'center' },
  segmentoActivo: { backgroundColor: color.crema, borderColor: color.crema },
  foco: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.espuma, outlineOffset: 3 } as object,
  totales: { gap: espacio[2], paddingTop: espacio[3], borderTopWidth: 1, borderTopColor: color.tostado },
});
