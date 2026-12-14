import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { color, radio } from '@/tema';
import { MOTOR_MAPA_JS, type EstadoMapa } from './motor';

// Los tipos de react-native-webview todavía no coinciden con los de esta versión de React Native
const VistaWeb = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

// Versión de maplibre-gl que carga el WebView (la misma que usa la web)
const VERSION_MAPLIBRE = '6.22.0';

export type PropsMapa = EstadoMapa & {
  alto: number;
  etiqueta: string;
  onElegir?: (punto: [number, number]) => void;
};

function armarHtml(inicial: EstadoMapa) {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@${VERSION_MAPLIBRE}/dist/maplibre-gl.css">
<script src="https://unpkg.com/maplibre-gl@${VERSION_MAPLIBRE}/dist/maplibre-gl.js"></script>
<style>html,body,#mapa{margin:0;height:100%;background:${color.espresso}}</style>
</head><body><div id="mapa"></div><script>
${MOTOR_MAPA_JS}
window.motor = crearMotor(maplibregl, document.getElementById('mapa'), ${JSON.stringify(inicial)}, function (p) {
  window.ReactNativeWebView.postMessage(JSON.stringify(p));
});
</script></body></html>`;
}

export function Mapa({ alto, etiqueta, onElegir, ...estado }: PropsMapa) {
  const web = useRef<WebView>(null);
  const clave = JSON.stringify(estado);
  // El HTML se arma una sola vez; los cambios se mandan con injectJavaScript
  const [html] = useState(() => armarHtml(estado));

  useEffect(() => {
    web.current?.injectJavaScript(`window.motor && window.motor.actualizar(${clave}); true;`);
  }, [clave]);

  function alMensaje(e: WebViewMessageEvent) {
    try {
      const p = JSON.parse(e.nativeEvent.data);
      if (Array.isArray(p) && p.length === 2) onElegir?.([Number(p[0]), Number(p[1])]);
    } catch {
      // Mensaje inesperado: se ignora
    }
  }

  return (
    <View
      style={{ height: alto, borderRadius: radio.md, overflow: 'hidden', backgroundColor: color.espresso }}
      accessibilityLabel={etiqueta}
    >
      <VistaWeb
        ref={web}
        source={{ html, baseUrl: 'https://granonegro.local/' }}
        originWhitelist={['*']}
        onMessage={alMensaje}
        style={{ backgroundColor: color.espresso }}
        scrollEnabled={false}
        nestedScrollEnabled
      />
    </View>
  );
}
