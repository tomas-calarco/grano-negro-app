import { router } from 'expo-router';
import { RUTA_CARTA, RUTA_REPARTIDOR } from '@/lib/rutas';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Acento, Boton, Campo, MensajeError, Pantalla, Titulo } from '@/componentes/ui';
import { useSesion } from '@/lib/sesion';
import { color, espacio, tipo } from '@/tema';

// Cuentas demo públicas (también están en el README). No son secretos.
const DEMOS = [
  { rol: 'Cliente', email: 'cliente@grano-negro.test' },
  { rol: 'Repartidor', email: 'repartidor@grano-negro.test' },
];
const PASSWORD_DEMO = 'demo1234';

export default function Login() {
  const { entrar } = useSesion();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e = email, p = password) {
    setError('');
    if (!e.trim() || !p) {
      setError('Completá el email y la contraseña.');
      return;
    }
    setEnviando(true);
    try {
      const usuario = await entrar(e, p);
      router.replace(usuario.rol === 'REPARTIDOR' ? RUTA_REPARTIDOR : RUTA_CARTA);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  function usarDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(PASSWORD_DEMO);
    enviar(demoEmail, PASSWORD_DEMO);
  }

  return (
    <Pantalla>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.marca}>
            <Titulo display>Grano{'\n'}Negro</Titulo>
            <Acento>Tu café, recién molido, a un toque.</Acento>
          </View>

          <View style={estilos.form}>
            <Campo
              etiqueta="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="username"
              error={error || undefined}
            />
            <Campo
              etiqueta="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              onSubmitEditing={() => enviar()}
              error={error || undefined}
            />
            {error ? <MensajeError>{error}</MensajeError> : null}
            <Boton texto="Entrar" onPress={() => enviar()} cargando={enviando} />
          </View>

          <View style={estilos.demo}>
            <Text style={[tipo.etiqueta, { color: color.textoSuave }]}>Probá la demo como</Text>
            <View style={estilos.demoBotones}>
              {DEMOS.map((d) => (
                <View key={d.rol} style={{ flex: 1 }}>
                  <Boton texto={d.rol} variante="secundario" onPress={() => usarDemo(d.email)} deshabilitado={enviando} />
                </View>
              ))}
            </View>
            <Text style={[tipo.chico, { color: color.textoSuave }]}>Es una demo con cuentas compartidas: no pongas datos reales. Todo se reinicia cada noche.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  contenido: { flexGrow: 1, justifyContent: 'center', paddingVertical: espacio[6], gap: espacio[5] },
  marca: { gap: espacio[2] },
  form: { gap: espacio[4] },
  demo: { gap: espacio[3], paddingTop: espacio[4], borderTopWidth: 1, borderTopColor: color.tostado },
  demoBotones: { flexDirection: 'row', gap: espacio[3] },
});
