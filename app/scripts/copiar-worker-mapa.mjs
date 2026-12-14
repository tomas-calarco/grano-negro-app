// Copia el "worker" de MapLibre a public/ para que la versión web lo sirva.
// Metro (el empaquetador de Expo) no sabe armar workers, así que el mapa web lo carga desde /maplibre/.
// Se corre solo después de cada npm install (script "postinstall").
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('public/maplibre', { recursive: true });
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'public/maplibre/maplibre-gl-worker.mjs');
console.log('Worker de MapLibre copiado a public/maplibre/');
