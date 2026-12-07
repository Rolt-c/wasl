// Builds web/data/network.json from data/network.source.json.
// Fills distanceKm on every edge: great-circle length along the edge's waypoints x the mode's detour factor.
// Optional: `node tools/build-network.mjs --osrm` replaces road distances with OSRM driving distances
// from the public demo server (router.project-osrm.org). Use sparingly; it is rate limited.
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const src = JSON.parse(await readFile(new URL('data/network.source.json', root), 'utf8'));
const useOsrm = process.argv.includes('--osrm');

const rad = (x) => (x * Math.PI) / 180;
export function haversineKm([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

const byId = Object.fromEntries(src.nodes.map((n) => [n.id, n]));
let osrmCount = 0;
for (const e of src.edges) {
  const a = byId[e.a], b = byId[e.b];
  if (!a || !b) throw new Error(`Edge ${e.id} points to a missing node`);
  const pts = [[a.lon, a.lat], ...(e.waypoints ?? []), [b.lon, b.lat]];
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += haversineKm(pts[i - 1], pts[i]);
  e.distanceKm = Math.round(d * src.modes[e.mode].detourFactor);
  e.distanceSource = 'great-circle x detour factor';
  if (useOsrm && e.mode === 'road') {
    const coords = pts.map((p) => p.join(',')).join(';');
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`);
    if (res.ok) {
      const j = await res.json();
      if (j.routes?.[0]) { e.distanceKm = Math.round(j.routes[0].distance / 1000); e.distanceSource = 'OSRM driving'; osrmCount++; }
    }
    await new Promise((r) => setTimeout(r, 1100));
  }
}
await writeFile(new URL('web/data/network.json', root), JSON.stringify(src, null, 1) + '\n');
console.log(`network.json: ${src.nodes.length} nodes, ${src.edges.length} edges${useOsrm ? `, ${osrmCount} OSRM road distances` : ''}`);
