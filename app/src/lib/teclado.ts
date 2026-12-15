import { Platform } from 'react-native';

// En la web, react-native-web solo acepta Enter en casillas, opciones y pestañas: esto suma la barra espaciadora.
// Uso: <Pressable role="radio" onPress={elegir} {...conEspacio(elegir)} />
export function conEspacio(accion: () => void): object {
  if (Platform.OS !== 'web') return {};
  return {
    onKeyDown: (e: { key: string; preventDefault: () => void }) => {
      if (e.key !== ' ') return;
      e.preventDefault();
      accion();
    },
  };
}
