import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Opcion, Producto } from './api';

export type ItemCarrito = {
  clave: string;
  producto: Pick<Producto, 'id' | 'nombre' | 'imagen'>;
  opciones: Opcion[];
  cantidad: number;
  // Precio que se muestra en la app. El servidor lo vuelve a calcular al confirmar.
  precioUnitario: number;
};

type Carrito = {
  items: ItemCarrito[];
  cantidadTotal: number;
  subtotal: number;
  agregar: (producto: Producto, opciones: Opcion[], cantidad: number) => void;
  cambiarCantidad: (clave: string, cantidad: number) => void;
  vaciar: () => void;
};

export const MAX_CANTIDAD = 20;

const CarritoContexto = createContext<Carrito | null>(null);

export function ProveedorCarrito({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ItemCarrito[]>([]);

  function agregar(producto: Producto, opciones: Opcion[], cantidad: number) {
    // El mismo producto con las mismas opciones se suma a la misma línea
    const clave = `${producto.id}:${opciones.map((o) => o.id).sort((a, b) => a - b).join(',')}`;
    const precioUnitario = producto.precio + opciones.reduce((s, o) => s + o.recargo, 0);
    setItems((actuales) => {
      const existente = actuales.find((i) => i.clave === clave);
      if (existente) {
        return actuales.map((i) =>
          i.clave === clave ? { ...i, cantidad: Math.min(MAX_CANTIDAD, i.cantidad + cantidad) } : i,
        );
      }
      const { id, nombre, imagen } = producto;
      return [...actuales, { clave, producto: { id, nombre, imagen }, opciones, cantidad, precioUnitario }];
    });
  }

  function cambiarCantidad(clave: string, cantidad: number) {
    setItems((actuales) =>
      cantidad <= 0
        ? actuales.filter((i) => i.clave !== clave)
        : actuales.map((i) => (i.clave === clave ? { ...i, cantidad: Math.min(MAX_CANTIDAD, cantidad) } : i)),
    );
  }

  const cantidadTotal = items.reduce((s, i) => s + i.cantidad, 0);
  const subtotal = items.reduce((s, i) => s + i.precioUnitario * i.cantidad, 0);

  return (
    <CarritoContexto.Provider value={{ items, cantidadTotal, subtotal, agregar, cambiarCantidad, vaciar: () => setItems([]) }}>
      {children}
    </CarritoContexto.Provider>
  );
}

export function useCarrito() {
  const carrito = useContext(CarritoContexto);
  if (!carrito) throw new Error('useCarrito tiene que usarse dentro de ProveedorCarrito');
  return carrito;
}
