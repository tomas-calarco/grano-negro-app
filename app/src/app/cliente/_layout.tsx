import { Stack } from 'expo-router';
import { AvisoSalida } from '@/componentes/aviso-salida';
import { ProveedorCarrito } from '@/lib/carrito';
import { ProveedorCarta } from '@/lib/carta';
import { color } from '@/tema';

// Pantallas del cliente: carta, detalle de producto, carrito y pedidos
export default function LayoutCliente() {
  return (
    <ProveedorCarta>
      <ProveedorCarrito>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.espresso }, animation: 'slide_from_right' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="producto/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: color.crema } }} />
          <Stack.Screen name="carrito" />
          <Stack.Screen name="pedidos" />
          <Stack.Screen name="pedido/[id]" />
          <Stack.Screen name="sellos" />
        </Stack>
        <AvisoSalida />
      </ProveedorCarrito>
    </ProveedorCarta>
  );
}
