import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { color, radio } from '@/tema';
import { MOTOR_MAPA_JS, type EstadoMapa } from './motor';

type Motor = { actualizar: (e: EstadoMapa) => void; destruir: () => void };
type CrearMotor = (lib: typeof maplibregl, el: HTMLElement, e: EstadoMapa, onElegir: (p: [number, number]) => void) => Motor;

// El worker del mapa se sirve desde public/ (lo copia scripts/copiar-worker-mapa.mjs)
maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');

// El mismo motor que usa el WebView del celular (ver motor.ts)
const crearMotor = new Function(`${MOTOR_MAPA_JS}; return crearMotor;`)() as CrearMotor;

export type PropsMapa = EstadoMapa & {
  alto: number;
  etiqueta: string;
  onElegir?: (punto: [number, number]) => void;
};

export function Mapa({ alto, etiqueta, onElegir, ...estado }: PropsMapa) {
  const contenedor = useRef<HTMLDivElement>(null);
  const motor = useRef<Motor | null>(null);
  const alElegir = useRef(onElegir);
  const estadoActual = useRef(estado);

  useEffect(() => {
    alElegir.current = onElegir;
    estadoActual.current = estado;
  });

  useEffect(() => {
    if (!contenedor.current) return;
    motor.current = crearMotor(maplibregl, contenedor.current, estadoActual.current, (p) => alElegir.current?.(p));
    return () => {
      motor.current?.destruir();
      motor.current = null;
    };
  }, []);

  const clave = JSON.stringify(estado);
  useEffect(() => {
    motor.current?.actualizar(JSON.parse(clave));
  }, [clave]);

  return (
    <View style={{ height: alto, borderRadius: radio.md, overflow: 'hidden', backgroundColor: color.espresso }}>
      <div ref={contenedor} role="region" aria-label={etiqueta} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}
