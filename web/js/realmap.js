// Optional "real map" view: the same network and route drawn on OpenFreeMap vector tiles with MapLibre GL JS.
// Loaded only when the user asks for it, so the chart map keeps working offline.
import { edgePoints } from './map.js';

const VER = '4.7.1';
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
let map = null, ready = false, pending = null, onNodeCb = null;

function loadLib() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  return new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = `https://unpkg.com/maplibre-gl@${VER}/dist/maplibre-gl.css`;
    document.head.append(css);
    const js = document.createElement('script');
    js.src = `https://unpkg.com/maplibre-gl@${VER}/dist/maplibre-gl.js`;
    js.onload = () => (window.maplibregl ? resolve(window.maplibregl) : reject(new Error('maplibre missing')));
    js.onerror = () => reject(new Error('maplibre failed to load'));
    document.head.append(js);
  });
}

const fc = (features) => ({ type: 'FeatureCollection', features });

export async function openReal(el, onNode) {
  onNodeCb = onNode;
  if (map) return;
  const ml = await loadLib();
  map = new ml.Map({
    container: el, style: STYLE, bounds: [[34, 15.5], [56.5, 32.5]], fitBoundsOptions: { padding: 16 },
    attributionControl: { compact: true }, dragRotate: false,
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 15000);
    map.once('load', () => { clearTimeout(timer); resolve(); });
    map.on('error', (e) => { if (!map?.isStyleLoaded()) { clearTimeout(timer); reject(e.error ?? e); } });
  });
  for (const id of ['edges', 'route', 'nodes']) map.addSource(id, { type: 'geojson', data: fc([]) });
  const lineColor = (col) => ['case', ['==', ['get', 'state'], 'closed'], ['get', 'bad'], col];
  map.addLayer({ id: 'e-road', type: 'line', source: 'edges', filter: ['==', ['get', 'mode'], 'road'],
    paint: { 'line-color': lineColor(['get', 'road']), 'line-width': 1.6, 'line-opacity': ['case', ['==', ['get', 'state'], 'off'], 0.3, 0.9] } });
  map.addLayer({ id: 'e-rail', type: 'line', source: 'edges', filter: ['==', ['get', 'mode'], 'rail'],
    paint: { 'line-color': lineColor(['get', 'rail']), 'line-width': 2.4, 'line-dasharray': [3, 1.5], 'line-opacity': ['case', ['==', ['get', 'state'], 'off'], 0.3, 0.95] } });
  map.addLayer({ id: 'e-sea', type: 'line', source: 'edges', filter: ['==', ['get', 'mode'], 'sea'],
    paint: { 'line-color': lineColor(['get', 'sea']), 'line-width': 1.8, 'line-dasharray': [1, 2.5], 'line-opacity': 0.9 } });
  map.addLayer({ id: 'route-halo', type: 'line', source: 'route', paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': ['get', 'color'], 'line-width': 5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
  map.addLayer({ id: 'n-dot', type: 'circle', source: 'nodes',
    paint: { 'circle-radius': ['case', ['get', 'od'], 8, ['==', ['get', 'type'], 'city'], 4.5, 6], 'circle-color': ['get', 'fill'],
      'circle-stroke-color': ['get', 'stroke'], 'circle-stroke-width': 1.5 } });
  map.addLayer({ id: 'n-label', type: 'symbol', source: 'nodes',
    layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-optional': true },
    paint: { 'text-color': '#13242e', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } });
  map.on('click', 'n-dot', (e) => { const id = e.features?.[0]?.properties?.id; if (id && onNodeCb) onNodeCb(id); });
  map.on('mouseenter', 'n-dot', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'n-dot', () => { map.getCanvas().style.cursor = ''; });
  ready = true;
  if (pending) updateReal(pending);
}

/** d: { net, edgeState, option, from, to, closed:Set, label(n), colors:{road,rail,sea,bad,mg,ink,pan} } */
export function updateReal(d) {
  if (!ready) { pending = d; return; }
  const { net, colors: c } = d;
  map.getSource('edges').setData(fc(net.edges.map((e) => ({
    type: 'Feature', geometry: { type: 'LineString', coordinates: edgePoints(net, e) },
    properties: { mode: e.mode, state: d.edgeState(e), road: c.road, rail: c.rail, sea: c.sea, bad: c.bad },
  }))));
  const coords = [];
  for (const s of d.option?.steps ?? []) {
    const pts = edgePoints(net, net.edges.find((e) => e.id === s.edgeId), s.from);
    coords.push(...(coords.length ? pts.slice(1) : pts));
  }
  map.getSource('route').setData(fc(coords.length ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { color: c.mg } }] : []));
  map.getSource('nodes').setData(fc(net.nodes.map((n) => {
    const od = n.id === d.from || n.id === d.to;
    return {
      type: 'Feature', geometry: { type: 'Point', coordinates: [n.lon, n.lat] },
      properties: { id: n.id, name: d.label(n), type: n.type, od, fill: d.closed.has(n.id) ? c.bad : od ? c.mg : n.type === 'city' ? '#ffffff' : c.ink, stroke: n.type === 'city' && !od ? c.ink : '#ffffff' },
    };
  })));
}

export function closeReal() {
  if (map) map.remove();
  map = null; ready = false; pending = null;
}
