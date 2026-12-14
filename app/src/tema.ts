// Tokens de DESIGN.md (raíz del repo). Las pantallas usan estos nombres, nunca valores sueltos.
export const color = {
  espresso: '#1E120C',
  tostado: '#4A2C1D',
  crema: '#F3E6D3',
  espuma: '#FFF8EE',
  caramelo: '#D9822B',
  cereza: '#8E2C1F',
  textoSuave: '#C9B59E',
  textoSuaveClaro: '#6B5444',
  exito: '#7FB069',
  aviso: '#E8B04B',
  error: '#E5604D',
} as const;

export const fuente = {
  display: 'Anton_400Regular',
  acento: 'Fraunces_400Regular_Italic',
  acentoFuerte: 'Fraunces_600SemiBold_Italic',
  texto: 'DMSans_400Regular',
  textoMedio: 'DMSans_500Medium',
  textoBold: 'DMSans_700Bold',
} as const;

export const tipo = {
  display: { fontFamily: fuente.display, fontSize: 48, lineHeight: 52, textTransform: 'uppercase' },
  titulo: { fontFamily: fuente.display, fontSize: 32, lineHeight: 38, textTransform: 'uppercase' },
  subtitulo: { fontFamily: fuente.display, fontSize: 22, lineHeight: 28, textTransform: 'uppercase' },
  acento: { fontFamily: fuente.acento, fontSize: 20, lineHeight: 26 },
  cuerpoL: { fontFamily: fuente.textoBold, fontSize: 18, lineHeight: 26 },
  cuerpo: { fontFamily: fuente.texto, fontSize: 16, lineHeight: 24 },
  chico: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20 },
  etiqueta: { fontFamily: fuente.textoBold, fontSize: 12, lineHeight: 16, letterSpacing: 1.4, textTransform: 'uppercase' },
} as const;

export const espacio = { 1: 4, 2: 8, 3: 16, 4: 24, 5: 32, 6: 48, 7: 64 } as const;
export const radio = { sm: 8, md: 16, lg: 24, pill: 999 } as const;
export const MARGEN = 20;
export const ANCHO_MAXIMO_WEB = 480;
