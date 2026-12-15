// Dirección del back. En el celular con Expo Go, "localhost" es el celular:
// hay que poner la IP de la compu en EXPO_PUBLIC_API_URL (ver .env.example).
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';

export type Rol = 'CLIENTE' | 'REPARTIDOR' | 'LOCAL';
export type Usuario = { id: number; email: string; nombre: string; rol: Rol };

export type Opcion = { id: number; nombre: string; recargo: number };
export type GrupoOpciones = { id: number; nombre: string; unica: boolean; opciones: Opcion[] };
export type Producto = {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  imagen: string | null;
  grupos: GrupoOpciones[];
};
export type Categoria = { id: number; nombre: string; sumaSello: boolean; productos: Producto[] };

export class ErrorApi extends Error {
  constructor(mensaje: string, public status = 0) {
    super(mensaje);
  }
}

export async function api<T>(ruta: string, opciones: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opciones.token) headers.Authorization = `Bearer ${opciones.token}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      method: opciones.method ?? 'GET',
      headers,
      body: opciones.body ? JSON.stringify(opciones.body) : undefined,
    });
  } catch {
    throw new ErrorApi('No pudimos conectar con el servidor. Revisá tu conexión.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new ErrorApi(datos.error ?? 'Algo salió mal. Probá de nuevo.', res.status);
  return datos as T;
}

export const urlImagen = (ruta: string) => `${API_URL}${ruta}`;
export const formatoPrecio = (n: number) => `$ ${n.toLocaleString('es-AR')}`;

export type EstadoPedido = 'RECIBIDO' | 'EN_PREPARACION' | 'LISTO' | 'EN_CAMINO' | 'ENTREGADO' | 'CANCELADO';
export type ItemPedido = {
  id: number;
  cantidad: number;
  precioUnitario: number;
  opciones: string[];
  // Unidades gratis por la tarjeta de sellos
  gratis: number;
  producto: { nombre: string; imagen: string | null };
};
export type Calificacion = { estrellas: number; comentario: string | null };
export type Pedido = {
  id: number;
  estado: EstadoPedido;
  tipoEntrega: 'RETIRO' | 'ENVIO';
  medioPago: 'EFECTIVO' | 'MERCADO_PAGO';
  estadoPago: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | null;
  urlPago: string | null;
  direccion: string | null;
  notas: string | null;
  // Código de 4 números para darle al repartidor (solo envíos)
  codigoEntrega: string | null;
  costoEnvio: number;
  descuento: number;
  total: number;
  creadoEn: string;
  items: ItemPedido[];
  calificacion: Calificacion | null;
  // Solo viene en el detalle
  repartidor?: { nombre: string } | null;
  seguimiento?: Seguimiento | null;
};

export const formatoHora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const formatoFecha = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// Seguimiento de un envío (etapa 4). Los puntos son [lng, lat].
export type Punto = [number, number];
export type Llegada = { desde: string; hasta: string };

// Lo que comparten el cliente y el repartidor para animar la moto
export type Recorrido = {
  local: Punto;
  ruta: Punto[] | null;
  // Fracciones (0 a 1) del viaje completo que cubre "ruta": el cliente solo recibe el tramo hasta su casa
  tramo: [number, number];
  simInicio: string | null;
  duracionSimulacionSeg: number;
  // Hasta dónde avanza la moto (0 a 1): frena en la primera casa sin entregar
  tope: number;
  ahora: string;
};

// Seguimiento que ve el cliente
export type Seguimiento = Recorrido & {
  destino: Punto;
  parada: number | null;
  totalParadas: number | null;
  // Rango de llegada estimado (ISO), calculado en el servidor
  llegada: Llegada | null;
};

// Viaje que ve el repartidor: el recorrido completo con todas las paradas
export type ParadaViaje = {
  pedidoId: number;
  numero: number;
  punto: Punto;
  fraccion: number;
  entregado: boolean;
  llegada: Llegada | null;
};

// Distancia en metros entre dos puntos (aproximación plana: alcanza para cuadras)
export function metrosEntre(a: Punto, b: Punto) {
  const x = (b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot(x, b[1] - a[1]) * 111195;
}

// Punto a una fracción (0 a 1) del recorrido, medido por distancia (igual que en el servidor)
export function puntoEnRuta(ruta: Punto[] | null, fraccion: number): Punto | null {
  if (!ruta?.length) return null;
  if (fraccion <= 0) return ruta[0];
  if (fraccion >= 1) return ruta[ruta.length - 1];
  const tramos: number[] = [];
  let total = 0;
  for (let i = 1; i < ruta.length; i++) {
    const d = Math.hypot(ruta[i][0] - ruta[i - 1][0], ruta[i][1] - ruta[i - 1][1]);
    tramos.push(d);
    total += d;
  }
  let objetivo = total * fraccion;
  for (let i = 0; i < tramos.length; i++) {
    if (objetivo <= tramos[i]) {
      const t = tramos[i] ? objetivo / tramos[i] : 0;
      return [ruta[i][0] + (ruta[i + 1][0] - ruta[i][0]) * t, ruta[i][1] + (ruta[i + 1][1] - ruta[i][1]) * t];
    }
    objetivo -= tramos[i];
  }
  return ruta[ruta.length - 1];
}
