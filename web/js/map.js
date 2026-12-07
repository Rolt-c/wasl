// SVG "survey chart" map. Redraws at real pixel size so labels stay readable on phones.
const SC = 36;

export function makeProjection(view) {
  const W = (view.east - view.west) * view.cosLat * SC, H = (view.north - view.south) * SC;
  const P = ([lon, lat]) => [(lon - view.west) * view.cosLat * SC, (view.north - lat) * SC];
  return { W, H, P };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function edgePoints(net, e, from) {
  const pts = [[net.byId[e.a].lon, net.byId[e.a].lat], ...(e.waypoints ?? []), [net.byId[e.b].lon, net.byId[e.b].lat]];
  return from && from !== e.a ? pts.reverse() : pts;
}

/**
 * @param svg      target <svg>
 * @param o        { basemap, net, proj, edgeState(e) -> 'open'|'off'|'closed', option, from, to, closed:Set, label(n) }
 */
export function drawMap(svg, o) {
  const { W, H, P } = o.proj;
  svg.setAttribute('viewBox', `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
  const cw = Math.max(svg.clientWidth, 1), k = W / cw, narrow = cw < 560, fz = (narrow ? 11 : 12.5) * k;
  const line = (pts) => 'M' + pts.map((p) => P(p).map((v) => v.toFixed(1)).join(' ')).join('L');
  const v = o.basemap.view;
  let h = `<rect width="${W}" height="${H}" fill="var(--sea)"/>`;
  for (let lon = 36; lon <= 60; lon += 4) { const x = P([lon, 0])[0].toFixed(1); h += `<line class="gr" x1="${x}" y1="0" x2="${x}" y2="${H}"/>`; }
  for (let lat = 14; lat <= 32; lat += 4) { const y = P([v.west, lat])[1].toFixed(1); h += `<line class="gr" x1="0" y1="${y}" x2="${W}" y2="${y}"/>`; }
  for (const p of o.basemap.other) h += `<path d="${line(p)}Z" class="oth"/>`;
  h += `<path d="${line(o.basemap.ksa)}Z" class="ksa"/>`;

  const order = { road: 0, rail: 1, sea: 2 };
  for (const e of [...o.net.edges].sort((a, b) => order[a.mode] - order[b.mode])) {
    const st = o.edgeState(e);
    h += `<path class="ed ${e.mode}${st === 'off' ? ' plan' : ''}${st === 'closed' ? ' cl' : ''}" d="${line(edgePoints(o.net, e))}"/>`;
  }

  if (o.option) {
    const legPaths = [];
    let prevMode = null;
    for (const s of o.option.steps) {
      if (s.mode !== prevMode) { legPaths.push([]); prevMode = s.mode; }
      const cur = legPaths.at(-1), pts = edgePoints(o.net, o.net.edges.find((e) => e.id === s.edgeId), s.from);
      cur.push(...(cur.length ? pts.slice(1) : pts));
    }
    for (const pts of legPaths) if (pts.length) h += `<path class="hl0" d="${line(pts)}"/>`;
    legPaths.forEach((pts, i) => { if (pts.length) h += `<path class="hl" d="${line(pts)}"/><path class="hlhit" data-leg="${i}" d="${line(pts)}"/>`; });
  }

  for (const n of o.net.nodes) {
    const [x, y] = P([n.lon, n.lat]), cl = o.closed.has(n.id), od = n.id === o.from || n.id === o.to;
    const r0 = (n.type === 'city' ? 4.2 : 6) * k, sw = 1.6 * k;
    const fill = od ? 'var(--mg)' : n.type === 'city' ? 'var(--pan)' : 'var(--ink)';
    const st = `stroke="${n.type === 'city' && !od ? 'var(--ink)' : 'var(--pan)'}" stroke-width="${sw}"`;
    if (od) h += `<circle cx="${x}" cy="${y}" r="${r0 + 5 * k}" fill="none" stroke="var(--mg)" stroke-width="${2 * k}"/>`;
    if (n.type === 'seaport') h += `<rect x="${x - r0}" y="${y - r0}" width="${2 * r0}" height="${2 * r0}" rx="${1.5 * k}" fill="${fill}" ${st}/>`;
    else if (n.type === 'dryport') { const q = r0 * 1.35; h += `<path d="M${x} ${y - q}L${x + q} ${y}L${x} ${y + q}L${x - q} ${y}Z" fill="${fill}" ${st}/>`; }
    else if (n.type === 'logistics_zone') { const q = r0 * 1.1; h += `<path d="M${x} ${y - q * 1.2}L${x + q} ${y + q * .8}L${x - q} ${y + q * .8}Z" fill="${fill}" ${st}/>`; }
    else h += `<circle cx="${x}" cy="${y}" r="${r0}" fill="${fill}" ${st}/>`;
    if (cl) { const q = r0 + 4 * k; h += `<path d="M${x - q} ${y - q}L${x + q} ${y + q}M${x + q} ${y - q}L${x - q} ${y + q}" stroke="var(--bad)" stroke-width="${2.6 * k}" stroke-linecap="round"/>`; }
    const showLabel = od || (n.label !== 'n' && (!narrow || n.type === 'seaport' || n.id === 'RDP'));
    if (showLabel) {
      const g = r0 + 5 * k; let tx = x + g, ty = y, an = 'start', dy = '.35em';
      if (n.label === 'l') { tx = x - g; an = 'end'; }
      else if (n.label === 't') { tx = x; ty = y - g - 2 * k; an = 'middle'; dy = '0'; }
      else if (n.label === 'b') { tx = x; ty = y + g; an = 'middle'; dy = '.8em'; }
      h += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" dy="${dy}" text-anchor="${an}" style="font-size:${fz.toFixed(1)}px;stroke-width:${(3.2 * k).toFixed(1)}px${od ? ';font-weight:800;fill:var(--mg)' : ''}">${esc(o.label(n))}</text>`;
    }
  }
  for (const n of o.net.nodes) {
    const [x, y] = P([n.lon, n.lat]);
    h += `<circle class="hit" data-id="${n.id}" cx="${x}" cy="${y}" r="${(narrow ? 16 : 20) * k}" tabindex="0" role="button" aria-label="${esc(o.label(n, true))}"/>`;
  }
  svg.innerHTML = h;
}
