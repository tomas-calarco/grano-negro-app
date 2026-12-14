// Guarda el token de sesión en el llavero seguro del celular (iOS Keychain / Android Keystore)
import * as SecureStore from 'expo-secure-store';

export const almacen = {
  leer: (clave: string) => SecureStore.getItemAsync(clave),
  guardar: (clave: string, valor: string) => SecureStore.setItemAsync(clave, valor),
  borrar: (clave: string) => SecureStore.deleteItemAsync(clave),
};
