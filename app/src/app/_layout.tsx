import { Anton_400Regular } from '@expo-google-fonts/anton';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Fraunces_400Regular_Italic, Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ProveedorSesion, useSesion } from '@/lib/sesion';
import { color } from '@/tema';

SplashScreen.preventAutoHideAsync();

function Navegacion() {
  const { usuario, cargando } = useSesion();
  const [fuentesListas] = useFonts({
    Anton_400Regular,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    Fraunces_400Regular_Italic,
    Fraunces_600SemiBold_Italic,
  });
  const listo = fuentesListas && !cargando;

  useEffect(() => {
    if (listo) SplashScreen.hideAsync();
  }, [listo]);

  if (!listo) return null;

  // Cada rol solo puede entrar a sus pantallas (y el servidor vuelve a chequearlo en cada pedido).
  // index es el login: si no se puede entrar a una pantalla, Expo Router manda a la primera permitida.
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.espresso }, animation: 'fade' }}>
      <Stack.Protected guard={!usuario}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={usuario?.rol === 'CLIENTE'}>
        <Stack.Screen name="cliente" />
      </Stack.Protected>
      <Stack.Protected guard={usuario?.rol === 'REPARTIDOR'}>
        <Stack.Screen name="repartidor" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ProveedorSesion>
      <StatusBar style="light" />
      <Navegacion />
    </ProveedorSesion>
  );
}
