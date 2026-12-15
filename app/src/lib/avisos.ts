// Avisos push en el celular ("Tu pedido salió" con la app cerrada).
// Se activan cuando el proyecto está vinculado con expo.dev (etapa 7): hasta entonces no hacen nada.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { api } from './api';

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
const disponible = Boolean(projectId) && Device.isDevice;
// La librería se carga solo si hace falta: en Expo Go no tiene avisos push
const libreria = () => import('expo-notifications');

let registrado: string | null = null;

// Pide permiso y le pasa al servidor la dirección de este celular
export async function activarAvisos(token: string | null) {
  if (!disponible || !token || registrado) return;
  try {
    const N = await libreria();
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('pedidos', { name: 'Tus pedidos', importance: N.AndroidImportance.HIGH });
    }
    let { granted } = await N.getPermissionsAsync();
    if (!granted) ({ granted } = await N.requestPermissionsAsync());
    if (!granted) return;
    const { data } = await N.getExpoPushTokenAsync({ projectId });
    await api('/api/pedidos/dispositivo', { method: 'POST', token, body: { token: data } });
    registrado = data;
  } catch {
    // Sin avisos push la app funciona igual: queda el aviso adentro
  }
}

// Al cerrar sesión, este celular deja de recibir los avisos de esa cuenta
export async function desactivarAvisos(token: string | null) {
  if (!disponible || !token) return;
  try {
    const N = await libreria();
    const { granted } = await N.getPermissionsAsync();
    if (!granted) return;
    const { data } = await N.getExpoPushTokenAsync({ projectId });
    await api('/api/pedidos/dispositivo', { method: 'DELETE', token, body: { token: data } });
  } catch {
    // Si no hay conexión, se cierra la sesión igual
  } finally {
    registrado = null;
  }
}

// Cuando se toca el aviso, abre ese pedido. Devuelve la función para dejar de escuchar.
export function alTocarAviso(abrir: (pedidoId: number) => void) {
  if (!disponible) return () => {};
  let activo = true;
  let quitar = () => {};
  libreria()
    .then((N) => {
      if (!activo) return;
      const usar = (r: { notification: { request: { content: { data?: Record<string, unknown> } } } } | null) => {
        const id = Number(r?.notification.request.content.data?.pedidoId);
        if (Number.isInteger(id) && id > 0) abrir(id);
      };
      // Si la app estaba cerrada y se abrió tocando el aviso
      usar(N.getLastNotificationResponse());
      N.clearLastNotificationResponse();
      const suscripcion = N.addNotificationResponseReceivedListener(usar);
      quitar = () => suscripcion.remove();
    })
    .catch(() => {});
  return () => {
    activo = false;
    quitar();
  };
}
