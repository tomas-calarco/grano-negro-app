// Motor del mapa (MapLibre + OpenFreeMap / OpenStreetMap).
//
// Es código JavaScript en texto porque se usa igual en dos lugares:
// - en la web, se ejecuta en la misma página (mapa.web.tsx)
// - en el celular, se ejecuta dentro de un WebView (mapa.tsx), que no comparte código con la app
// Así el mapa se ve y se comporta igual en los dos.

import { color } from '@/tema';

export const ESTILO_MAPA = 'https://tiles.openfreemap.org/styles/dark';

export type EstadoMapa = {
  // Puntos [lng, lat]
  local: [number, number];
  destino: [number, number] | null;
  ruta: [number, number][] | null;
  moto: [number, number] | null;
  // true: tocar el mapa o arrastrar el pin cambia el destino (para elegir la dirección)
  elegible: boolean;
  // Paradas numeradas de un viaje con varios pedidos (solo las ve el repartidor)
  paradas?: { punto: [number, number]; numero: number; entregado: boolean }[];
  // Al cambiar este número, el mapa se centra en el destino (al elegir una dirección sugerida)
  centrar?: number;
};

const ICONO_GRANO = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><ellipse cx="12" cy="12" rx="6" ry="9" fill="${color.caramelo}"/><path d="M12 3.5c-3 5 3 12 0 17" fill="none" stroke="${color.espresso}" stroke-width="2" stroke-linecap="round"/></svg>`;
const ICONO_CASA = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" fill="${color.crema}"/></svg>`;
const ICONO_MOTO = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="${color.espresso}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M8.5 17h6l-3-7H8M14 6h3l1.5 4M11.5 10H17l1.5 7"/></svg>`;

export const MOTOR_MAPA_JS = `
function crearMotor(maplibregl, contenedor, inicial, onElegir) {
  // Atribución de OpenStreetMap (obligatoria) con los colores de la marca
  if (!document.getElementById('estilo-mapa-gn')) {
    var css = document.createElement('style');
    css.id = 'estilo-mapa-gn';
    css.textContent =
      '.maplibregl-ctrl-attrib{background:rgba(30,18,12,.85)!important;color:${color.textoSuave};font-size:11px}' +
      '.maplibregl-ctrl-attrib a{color:${color.crema}!important}' +
      '.maplibregl-ctrl-attrib-button{filter:invert(1)}';
    document.head.appendChild(css);
  }
  var estado = inicial;
  var listo = false;
  var destinoAnterior = null;
  var centrarAnterior = estado.centrar || 0;

  var mapa = new maplibregl.Map({
    container: contenedor,
    style: ${JSON.stringify(ESTILO_MAPA)},
    center: estado.local,
    zoom: 14,
    attributionControl: { compact: true },
    dragRotate: false,
    pitchWithRotate: false,
  });
  mapa.touchZoomRotate.disableRotation();

  function marcador(html, tam, borde, fondo) {
    var el = document.createElement('div');
    el.innerHTML = html;
    el.style.cssText = 'width:' + tam + 'px;height:' + tam + 'px;border-radius:50%;display:grid;place-items:center;' +
      'background:' + fondo + ';border:3px solid ' + borde + ';box-sizing:border-box;';
    return el;
  }

  var mLocal = new maplibregl.Marker({ element: marcador(${JSON.stringify(ICONO_GRANO)}, 34, ${JSON.stringify(color.crema)}, ${JSON.stringify(color.espresso)}) });
  var elDestino = marcador(${JSON.stringify(ICONO_CASA)}, 34, ${JSON.stringify(color.crema)}, ${JSON.stringify(color.cereza)});
  var mDestino = new maplibregl.Marker({ element: elDestino, draggable: false });
  // Marcadores de las paradas numeradas (se rearman cuando cambian)
  var mParadas = [];
  var claveParadas = '';
  function dibujarParadas() {
    var lista = estado.paradas || [];
    var clave = JSON.stringify(lista);
    if (clave === claveParadas) return;
    claveParadas = clave;
    mParadas.forEach(function (m) { m.remove(); });
    mParadas = lista.map(function (p) {
      var texto = '<span style="font:700 15px/1 system-ui,sans-serif;color:' +
        (p.entregado ? ${JSON.stringify(color.espresso)} : ${JSON.stringify(color.crema)}) + '">' + (p.entregado ? '✓' : p.numero) + '</span>';
      var el = marcador(texto, 32, ${JSON.stringify(color.crema)}, p.entregado ? ${JSON.stringify(color.exito)} : ${JSON.stringify(color.cereza)});
      el.setAttribute('aria-label', 'Parada ' + p.numero + (p.entregado ? ', entregada' : ''));
      return new maplibregl.Marker({ element: el }).setLngLat(p.punto).addTo(mapa);
    });
  }

  var mMoto =new maplibregl.Marker({ element: marcador(${JSON.stringify(ICONO_MOTO)}, 40, ${JSON.stringify(color.espresso)}, ${JSON.stringify(color.caramelo)}) });

  mDestino.on('dragend', function () {
    var p = mDestino.getLngLat();
    onElegir([p.lng, p.lat]);
  });
  mapa.on('click', function (e) {
    if (!estado.elegible) return;
    onElegir([e.lngLat.lng, e.lngLat.lat]);
  });

  function encuadrar() {
    var puntos = [estado.local];
    if (estado.destino) puntos.push(estado.destino);
    (estado.paradas || []).forEach(function (p) { puntos.push(p.punto); });
    if (estado.ruta) puntos = puntos.concat(estado.ruta);
    if (puntos.length < 2) { mapa.easeTo({ center: estado.local, zoom: 14 }); return; }
    var b = new maplibregl.LngLatBounds(puntos[0], puntos[0]);
    puntos.forEach(function (p) { b.extend(p); });
    mapa.fitBounds(b, { padding: 48, maxZoom: 16, duration: 0 });
  }

  function dibujar() {
    if (!listo) return;
    mLocal.setLngLat(estado.local).addTo(mapa);

    if (estado.destino) mDestino.setLngLat(estado.destino).addTo(mapa); else mDestino.remove();
    mDestino.setDraggable(Boolean(estado.elegible));
    elDestino.style.cursor = estado.elegible ? 'grab' : 'default';

    dibujarParadas();
    if (estado.moto) mMoto.setLngLat(estado.moto).addTo(mapa); else mMoto.remove();

    var linea = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: estado.ruta || [] } };
    mapa.getSource('ruta').setData(linea);

    // Se reencuadra solo cuando cambia el destino desde afuera (no mientras el cliente lo está eligiendo)
    var clave = (estado.destino ? estado.destino.join(',') : '') + '|' + (estado.paradas ? estado.paradas.length : 0) + '|' + (estado.ruta ? estado.ruta.length : 0);
    if ((estado.centrar || 0) !== centrarAnterior) {
      centrarAnterior = estado.centrar || 0;
      if (estado.destino) mapa.easeTo({ center: estado.destino, zoom: 15.5 });
    }
    if (clave !== destinoAnterior) {
      if (!estado.elegible || destinoAnterior === null) encuadrar();
      destinoAnterior = clave;
    }
  }

  mapa.on('load', function () {
    mapa.addSource('ruta', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } } });
    mapa.addLayer({
      id: 'ruta', type: 'line', source: 'ruta',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ${JSON.stringify(color.caramelo)}, 'line-width': 5, 'line-opacity': 0.9 },
    });
    // La atribución arranca cerrada (se abre con el botón "i") para no tapar el mapa
    var atrib = contenedor.querySelector('.maplibregl-ctrl-attrib');
    if (atrib) atrib.classList.remove('maplibregl-compact-show');
    listo = true;
    dibujar();
  });

  return {
    actualizar: function (nuevo) { estado = nuevo; dibujar(); },
    destruir: function () { mapa.remove(); },
  };
}
`;
