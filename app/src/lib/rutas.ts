import type { Href } from 'expo-router';

// El tipado de Expo Router no reconoce "/cliente" (la carpeta con index), aunque la ruta funciona
export const RUTA_CARTA = '/cliente' as Href;
export const RUTA_REPARTIDOR = '/repartidor' as Href;
