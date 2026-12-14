import type { ParadaViaje, Punto, Recorrido } from '@/lib/api';
import { Mapa } from './mapa/mapa';

// Mapa de un envío. El cliente ve su casa; el repartidor, todas las paradas numeradas.
export function MapaEnvio({
  recorrido,
  destino = null,
  paradas,
  posicion,
  alto,
}: {
  recorrido: Recorrido;
  destino?: Punto | null;
  paradas?: ParadaViaje[];
  posicion: Punto | null;
  alto: number;
}) {
  return (
    <Mapa
      alto={alto}
      etiqueta={paradas ? `Mapa del viaje con ${paradas.length} paradas y el recorrido` : 'Mapa del envío: el local, tu dirección y el repartidor'}
      local={recorrido.local}
      destino={destino}
      ruta={recorrido.ruta}
      moto={posicion}
      elegible={false}
      paradas={paradas?.map((p) => ({ punto: p.punto, numero: p.numero, entregado: p.entregado }))}
    />
  );
}
