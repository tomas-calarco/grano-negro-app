import { useEffect, useState } from 'react';
import { puntoEnRuta, type Punto, type Recorrido } from './api';

// Calcula dónde está la moto ahora, a partir de cuándo empezó la simulación.
// Se recalcula varias veces por segundo, así la moto se mueve suave sin consultar al servidor.
//
// "progresoTotal" es el avance de todo el viaje. Si el recorrido es solo un tramo (el cliente ve
// el camino desde la parada anterior hasta su casa), "progreso" es el avance dentro de ese tramo
// y la moto aparece recién cuando entra en él.
export function useViaje(recorrido: Recorrido | null | undefined, enCamino: boolean) {
  const [ahora, setAhora] = useState(() => Date.now());
  const inicio = recorrido?.simInicio ? new Date(recorrido.simInicio).getTime() : null;
  const duracion = (recorrido?.duracionSimulacionSeg ?? 60) * 1000;
  const [f0, f1] = recorrido?.tramo ?? [0, 1];

  const tope = recorrido?.tope ?? 1;
  // La moto frena en la primera casa sin entregar hasta que el repartidor toca "Entregado"
  const progresoTotal = !enCamino || inicio == null ? 0 : Math.min(tope, Math.max(0, (ahora - inicio) / duracion));
  const animando = enCamino && inicio != null && progresoTotal < tope;

  useEffect(() => {
    if (!animando) return;
    const timer = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(timer);
  }, [animando]);

  // La próxima parada es la de este tramo cuando la parada anterior ya se entregó
  const esProxima = enCamino && progresoTotal >= f0 && (f0 === 0 || tope > f0);
  const progreso = f1 > f0 ? Math.min(1, Math.max(0, (progresoTotal - f0) / (f1 - f0))) : 1;
  const posicion: Punto | null = esProxima ? puntoEnRuta(recorrido?.ruta ?? null, progreso) : null;
  return { progresoTotal, progreso, posicion, esProxima, simulando: inicio != null, llego: esProxima && progreso >= 1 };
}
