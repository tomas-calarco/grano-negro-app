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
export type Categoria = { id: number; nombre: string; productos: Producto[] };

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
  producto: { nombre: string; imagen: string | null };
};
export type Pedido = {
  id: number;
  estado: EstadoPedido;
  tipoEntrega: 'RETIRO' | 'ENVIO';
  medioPago: 'EFECTIVO' | 'MERCADO_PAGO';
  direccion: string | null;
  notas: string | null;
  costoEnvio: number;
  total: number;
  creadoEn: string;
  items: ItemPedido[];
};

export const formatoFecha = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
