// Wasl UI: state, controls, results, scatter, scenario compare, sharing and export.
import { prepareNetwork, planRoutes } from './routing.js';
import { makeProjection, drawMap } from './map.js';
import { t, setLang, getLang, fmtHours, fmtSar, fmtCo2, fmtKm, nodeName, modeName, labelName, textOf } from './i18n.js';
import { apiHealthy, apiPlan, apiSavePlan, apiLoadPlan } from './api.js';
import { openReal, updateReal, closeReal } from './realmap.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MODE_COL = { road: 'var(--br)', rail: 'var(--rl)', sea: 'var(--sl)' };
const IC = {
  road: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M2 6h11v9H2zM13 9h4l4 4v2h-8z"/><circle cx="6" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/></svg>',
  rail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="6" y="3" width="12" height="13" rx="2"/><path d="M6 10h12M9 19l-2 3M15 19l2 3"/></svg>',
  sea: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 14l2 6h14l2-6zM6 14V9h12v5M12 4v5"/></svg>',
  dw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
};
const PARAMS = [['speedKmh', 'speed'], ['costPerTeuKm', 'costKm'], ['switchHandlingSar', 'handling'], ['switchHours', 'switchH'], ['co2KgPerTeuKm', 'co2Km']];

let net, basemap, proj;
try {
  [net, basemap] = await Promise.all([
    fetch('data/network.json').then((r) => r.json()).then(prepareNetwork),
    fetch('data/basemap.json').then((r) => r.json()),
  ]);
  proj = makeProjection(basemap.view);
} catch (e) {
  $('#ins').textContent = t('loadFail');
  throw e;
}

const DEF = { from: 'JED', to: 'DMM', cargo: 'dry', teu: 20, dwell: 72, sc: ['hormuz', 'red-sea'], closed: [], tap: 'to', lang: 'en', ov: {}, cmp: '', theme: 'auto', tab: 'route' };
const TODAY = ['hormuz', 'red-sea'];
let S = structuredClone(DEF);
try { const s = JSON.parse(localStorage.getItem('wasl-v3') || 'null'); if (s) S = { ...S, ...s }; } catch {}
let R = null, SEL = null, sel = null, useApi = false, lastHash = '', token = 0, query = '', realOn = false;

// ---------- hash (shareable URL) ----------
function toHash() {
  const p = new URLSearchParams({ from: S.from, to: S.to, cargo: S.cargo, teu: S.teu, dwell: S.dwell });
  if (S.sc.length) p.set('sc', S.sc.join(','));
  if (S.closed.length) p.set('closed', S.closed.join(','));
  if (S.lang !== 'en') p.set('lang', S.lang);
  return '#' + p.toString();
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const ok = (id) => !!net.byId[id];
  if (ok(p.get('from'))) S.from = p.get('from');
  if (ok(p.get('to'))) S.to = p.get('to');
  if (net.cargo[p.get('cargo')]) S.cargo = p.get('cargo');
  if (+p.get('teu') >= 1) S.teu = Math.round(+p.get('teu'));
  if (p.has('dwell') && +p.get('dwell') >= 0) S.dwell = +p.get('dwell');
  if (p.has('from')) {
    S.sc = (p.get('sc') || '').split(',').filter((id) => net.scenarios.some((s) => s.id === id));
    S.closed = (p.get('closed') || '').split(',').filter(ok);
  }
  if (p.get('lang') === 'ar' || p.get('lang') === 'en') S.lang = p.get('lang');
  return p.get('plan');
}
function persist() {
  try { localStorage.setItem('wasl-v3', JSON.stringify(S)); } catch {}
  lastHash = toHash();
  try { history.replaceState(null, '', lastHash); } catch {}
}

// ---------- engine ----------
const input = (sc = S.sc) => ({ from: S.from, to: S.to, cargo: S.cargo, teu: S.teu, dwellHours: S.dwell, scenarios: sc, closedNodes: S.closed, modeOverrides: S.ov });
async function run(inp) {
  if (useApi) {
    try { return await apiPlan(inp); } catch { useApi = false; badge(); }
  }
  return planRoutes(net, inp);
}
const badge = () => { $('#engine').textContent = t(useApi ? 'engineApi' : 'engineLocal'); $('#save').hidden = !useApi; };

// ---------- helpers ----------
const N = (id) => net.byId[id];
const allOpts = () => {
  if (!R) return [];
  const m = new Map();
  for (const o of [...R.options, ...R.pareto, ...(R.truckOnly ? [R.truckOnly] : [])]) if (!m.has(o.signature)) m.set(o.signature, o);
  return [...m.values()];
};
const isTruckOnly = (o) => R.truckOnly && o.signature === R.truckOnly.signature;
const labelsOf = (o) => (o.labels?.length ? o.labels.map(labelName).join(' · ') : isTruckOnly(o) ? t('truckOnly') : t('alt'));
const modesOf = (o, sep = ' → ') => [...new Set(o.legs.map((l) => modeName(l.mode)))].join(sep);
const pct = (a, b) => Math.round((1 - a / b) * 100);

function edgeState(e) {
  const act = net.scenarios.filter((s) => S.sc.includes(s.id));
  const open = new Set(act.flatMap((s) => s.openPlannedTags ?? [])), shut = new Set(act.flatMap((s) => s.closeEdgeTags ?? []));
  if (e.status === 'planned' && !e.tags.some((x) => open.has(x))) return 'off';
  if (e.tags.some((x) => shut.has(x)) || S.closed.includes(e.a) || S.closed.includes(e.b)) return 'closed';
  if (e.mode === 'rail' && !net.cargo[S.cargo].allowRail) return 'closed';
  return 'open';
}

async function copyText(txt, okMsg = t('copied')) {
  const fb = () => { const b = $('#cpbox'); b.hidden = false; b.value = txt; b.select(); $('#msg').textContent = t('copyFallback'); };
  try { await navigator.clipboard.writeText(txt); $('#msg').textContent = okMsg; } catch { fb(); }
}

// ---------- controls ----------
function buildControls() {
  setLang(S.lang);
  const groups = [['seaports', 'seaport'], ['dryports', 'dryport'], ['zones', 'logistics_zone'], ['cities', 'city']];
  fillPlaces();
  $('#cargo').innerHTML = Object.entries(net.cargo).map(([k, c]) => `<option value="${k}">${esc(textOf(c.name))}</option>`).join('');
  $('#scs').innerHTML = net.scenarios.map((s) =>
    `<button type="button" class="chip" data-sc="${s.id}" aria-pressed="false" title="${esc(textOf(s.description))}">${esc(textOf(s.label))}</button>`).join('');
  renderData();
  $('#q').placeholder = t('findPh');
  applyTheme();
  $('#realBtn').textContent = t(realOn ? 'chartMap' : 'realMap');
  syncControls();
}
function fillPlaces() {
  const groups = [['seaports', 'seaport'], ['dryports', 'dryport'], ['zones', 'logistics_zone'], ['cities', 'city']];
  const q = query.trim().toLowerCase();
  const hit = (n) => !q || [n.id, n.name.en, n.name.ar, n.short.en, n.short.ar].some((x) => x.toLowerCase().includes(q));
  const opts = (keep) => groups.map(([g, ty]) => {
    const list = net.nodes.filter((n) => n.type === ty && (hit(n) || n.id === keep));
    return list.length ? `<optgroup label="${esc(t(g))}">${list.map((n) => `<option value="${n.id}">${esc(nodeName(n))}${S.closed.includes(n.id) ? ` (${esc(t('closed'))})` : ''}</option>`).join('')}</optgroup>` : '';
  }).join('');
  $('#from').innerHTML = opts(S.from); $('#to').innerHTML = opts(S.to);
  $('#from').value = S.from; $('#to').value = S.to;
}
function renderData() {
  $('#facts').innerHTML = (net.facts ?? []).map((f) => `<details><summary>${esc(textOf(f.title))}</summary><p>${esc(textOf(f.body))}</p><a class="srcl" href="${esc(f.url)}" target="_blank" rel="noopener">${esc(t('source'))}: ${esc(f.label)}</a></details>`).join('');
  const rows = [];
  for (const m of Object.keys(net.modes)) for (const [p, k] of PARAMS) {
    const src = net.sources?.[`${m}.${p}`];
    rows.push(`<tr><td>${esc(modeName(m))} · ${esc(t(k))}</td><td class="n"><input type="number" step="any" min="0" data-m="${m}" data-p="${p}" aria-label="${esc(modeName(m))} ${esc(t(k))}"></td>
      <td>${src ? `<span class="badge ok">${esc(t('sourced'))}</span>` : `<span class="badge as">${esc(t('assumption'))}</span>`}</td>
      <td>${src ? `<details><summary class="srcl">${esc(src.label)}</summary><p class="srcl">${esc(textOf(src.note))}</p><a class="srcl" href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t('readMore'))}</a></details>` : ''}</td></tr>`);
  }
  $('#asm').innerHTML = `<thead><tr><th>${esc(t('param'))}</th><th>${esc(t('value'))}</th><th></th><th>${esc(t('source'))}</th></tr></thead><tbody>${rows.join('')}</tbody>`;
}
function applyTheme() {
  if (S.theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = S.theme;
  $('#theme').textContent = t({ auto: 'themeAuto', light: 'themeLight', dark: 'themeDark' }[S.theme] ?? 'themeAuto');
}
function syncControls() {
  $('#from').value = S.from; $('#to').value = S.to; $('#cargo').value = S.cargo; $('#teu').value = S.teu;
  $('#dwell').value = S.dwell; $('#dwv').textContent = `${S.dwell} ${t('h')}`;
  for (const c of document.querySelectorAll('[data-sc]')) c.setAttribute('aria-pressed', S.sc.includes(c.dataset.sc));
  const isToday = TODAY.every((x) => S.sc.includes(x)) && S.sc.length === TODAY.length;
  $('#today').hidden = isToday;
  $('#cargoSum').textContent = `${textOf(net.cargo[S.cargo].name)} · ${S.teu} TEU · ${S.dwell} ${t('h')}`;
  const act = net.scenarios.filter((s) => S.sc.includes(s.id));
  $('#cond').innerHTML = act.length
    ? `<div><details><summary><b>${esc(t('condShowing'))}</b> ${act.map((s) => esc(textOf(s.label))).join(' · ')}</summary><ul>${act.map((s) => `<li>${esc(textOf(s.description))}</li>`).join('')}</ul></details></div>`
    : `<div>${esc(t('condNormal'))}</div>`;
  for (const b of document.querySelectorAll('#tabs [data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === S.tab);
  for (const p of document.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== S.tab;
  for (const b of document.querySelectorAll('#tap button')) b.setAttribute('aria-pressed', b.dataset.v === S.tap);
  $('#mhint').textContent = t({ from: 'hintFrom', to: 'hintTo', close: 'hintClose' }[S.tap]);
  for (const i of document.querySelectorAll('#asm input')) i.value = S.ov[i.dataset.m]?.[i.dataset.p] ?? net.modes[i.dataset.m][i.dataset.p];
  $('#cmpSel').innerHTML = `<option value="">${esc(t('cmpNone'))}</option>` + net.scenarios.map((s) =>
    `<option value="${s.id}">${esc(t(S.sc.includes(s.id) ? 'toggleOff' : 'toggleOn'))} ${esc(textOf(s.label))}</option>`).join('');
  $('#cmpSel').value = S.cmp;
}

// ---------- update cycle ----------
async function update() {
  const my = ++token;
  syncControls();
  const r = await run(input());
  if (my !== token) return;
  R = r;
  const all = allOpts();
  SEL = all.find((o) => o.signature === sel) ?? R.options[0] ?? null;
  sel = SEL?.signature ?? null;
  render();
  persist();
  renderCompare(my);
}
function render() {
  $('#pop').hidden = true;
  renderMap(); renderResults(); drawScatter();
}
function renderMap() {
  const d = { basemap, net, proj, edgeState, option: SEL, from: S.from, to: S.to, closed: new Set(S.closed), label: (n, long) => nodeName(n, !long) };
  drawMap($('#map'), d);
  if (realOn) {
    const c = Object.fromEntries(['road', 'rail', 'sea', 'bad', 'mg', 'ink', 'pan'].map((k) => [k, resolveVars(`var(--${{ road: 'br', rail: 'rl', sea: 'sl' }[k] ?? k})`)]));
    updateReal({ ...d, colors: c });
  }
}
async function toggleReal() {
  const el = $('#real'), btn = $('#realBtn');
  if (realOn) { realOn = false; closeReal(); el.hidden = true; btn.textContent = t('realMap'); return; }
  el.hidden = false; btn.textContent = t('realLoading'); btn.disabled = true;
  try {
    await openReal(el, act);
    realOn = true; btn.textContent = t('chartMap'); renderMap();
  } catch {
    closeReal(); el.hidden = true; btn.textContent = t('realMap'); $('#msg').textContent = t('realFail');
  } finally { btn.disabled = false; }
}

function insight() {
  const r = SEL, B = R.truckOnly, a = esc(nodeName(N(S.from), true)), b = esc(nodeName(N(S.to), true));
  const modes = esc(modesOf(r, ' + '));
  if (B && B.signature !== r.signature) {
    const ph = [], dc = B.totalCostSar - r.totalCostSar, pco = pct(r.totalCo2Kg, B.totalCo2Kg), dt = r.totalHours - B.totalHours;
    if (dc > 0) ph.push(`${t('insSaves')} <em>${fmtSar(dc)}</em>`); else if (dc < 0) ph.push(t('insCostsMore', { x: fmtSar(-dc) }));
    if (pco > 0) ph.push(`${t('insCuts')} <em>${pco}%</em>`); else if (pco < 0) ph.push(t('insEmits', { x: -pco }));
    const tt = dt > 1 ? t('insLonger', { x: fmtHours(dt) }) : dt < -1 ? t('insSooner', { x: `<em>${fmtHours(-dt)}</em>` }) : '';
    return `${modes} ${t('insFromTo', { a, b })} ${ph.join(t('and'))} ${t('insAgainst')}${tt}.`;
  }
  if (B) {
    const better = (x) => x.totalCostSar <= r.totalCostSar && x.totalCo2Kg <= r.totalCo2Kg;
    const alt = R.options.filter((x) => x.signature !== r.signature).sort((x, y) => (better(y) - better(x)) || (x.totalCo2Kg - y.totalCo2Kg))[0];
    return t('insTruckBest', { a, b, t: `<em>${fmtHours(r.totalHours)}</em>` }) +
      (alt ? t(alt.totalCostSar <= r.totalCostSar ? 'insAltSaves' : 'insAltCosts', { m: esc(modesOf(alt, ' + ').toLowerCase()), c: fmtSar(Math.abs(r.totalCostSar - alt.totalCostSar)), p: pct(alt.totalCo2Kg, r.totalCo2Kg) }) : '.');
  }
  return t('insOnly', { m: modes, a, b, t: `<em>${fmtHours(r.totalHours)}</em>` });
}
const strip = (o) => `<div class="strip" aria-hidden="true">${o.legs.map((l) => `<span style="width:${(l.distanceKm / o.distanceKm * 100).toFixed(1)}%;background:${MODE_COL[l.mode]}"></span>`).join('')}</div>`;

function renderResults() {
  const ins = $('#ins');
  $('#warn').innerHTML = (R.warnings ?? []).map((w) => `<p class="warn">${esc(t(w === 'reefer-dwell' ? 'warnReefer' : 'warnOog'))}</p>`).join('');
  if (R.error || !SEL) {
    ins.textContent = t(R.error === 'same-node' ? 'errSame' : R.error === 'closed-endpoint' ? 'errClosed' : 'errNone');
    $('#opts').innerHTML = `<div class="empty">${esc(t('errNone'))}</div>`;
    $('#legs').innerHTML = ''; $('#bars').innerHTML = '';
    return;
  }
  ins.innerHTML = insight();
  const cards = [...R.options];
  if (!cards.some((o) => o.signature === SEL.signature)) cards.push(SEL);
  $('#opts').innerHTML = cards.map((o) => {
    const B = R.truckOnly, p = B && B.signature !== o.signature ? pct(o.totalCo2Kg, B.totalCo2Kg) : null;
    const vs = p === null ? '' : ` · ${Math.abs(p)}${t(p >= 0 ? 'lessCo2' : 'moreCo2')}`;
    return `<button class="opt" type="button" data-sig="${esc(o.signature)}" aria-pressed="${o.signature === SEL.signature}">
      <span class="k">${esc(labelsOf(o))}</span><span class="big num">${fmtHours(o.totalHours)}</span>
      <span class="sub"><span class="num">${fmtSar(o.totalCostSar)}</span><span class="num">${fmtCo2(o.totalCo2Kg)} CO₂</span></span>
      ${strip(o)}<span class="md">${esc(modesOf(o))} · ${fmtKm(o.distanceKm)}${vs}</span></button>`;
  }).join('');

  const o = N(S.from), cong = net.scenarios.some((s) => S.sc.includes(s.id) && s.nodeDelayHours?.[S.from]);
  let lg = `<li class="dw"><span class="ic" style="background:var(--mut)">${IC.dw}</span><span><b>${esc(t(o.type === 'city' ? 'pickup' : 'dwellRow'))} ${esc(nodeName(o))}</b><small>${esc(t(cong ? 'congNote' : 'dwellNote'))}</small></span><span class="r num">${fmtHours(R.dwellHours)}</span></li>`;
  lg += SEL.legs.map((l) => `<li><details><summary><span class="ic" style="background:${MODE_COL[l.mode]}">${IC[l.mode]}</span><span><b>${esc(nodeName(N(l.from), true))} → ${esc(nodeName(N(l.to), true))}</b><small>${esc(modeName(l.mode))}<span class="chev">${esc(t('showDetails'))}</span></small></span><span class="r num">${fmtHours(l.hours)}</span></summary>
    <dl><dt>${esc(t('distance'))}</dt><dd class="num">${fmtKm(l.distanceKm)}</dd><dt>${esc(t('cost'))}</dt><dd class="num">${fmtSar(l.costSar)}</dd><dt>CO₂</dt><dd class="num">${fmtCo2(l.co2Kg)}</dd>${l.via.length ? `<dt>${esc(t('via'))}</dt><dd>${l.via.map((v) => esc(nodeName(N(v), true))).join(getLang() === 'ar' ? '، ' : ', ')}</dd>` : ''}</dl></details></li>`).join('');
  lg += `<li class="tot"><span></span><span>${esc(t('total'))} · ${S.teu} TEU ${esc(textOf(net.cargo[S.cargo].name))}</span><span class="r"><span class="num">${fmtHours(SEL.totalHours)}</span><br><span class="num">${fmtSar(SEL.totalCostSar)}</span></span></li>`;
  $('#legs').innerHTML = lg;

  const rows = cards.map((x) => ({ n: labelsOf(x), x, s: x.signature === SEL.signature }));
  if (R.truckOnly && !rows.some((w) => w.x.signature === R.truckOnly.signature)) rows.push({ n: t('truckOnly'), x: R.truckOnly, s: false });
  $('#bars').innerHTML = [['totalHours', 'doorTime', fmtHours], ['totalCostSar', 'totalCost', fmtSar], ['totalCo2Kg', 'co2', fmtCo2]].map(([k, lbl, f]) => {
    const mx = Math.max(...rows.map((w) => w.x[k])) || 1;
    return `<div><h4>${esc(t(lbl))}</h4>${rows.map((w) => `<div class="br${w.s ? ' sel' : ''}"><span>${esc(w.n)}</span><span class="t"><span style="width:${(w.x[k] / mx * 100).toFixed(1)}%"></span></span><span class="v num">${f(w.x[k])}</span></div>`).join('')}</div>`;
  }).join('');
}

// ---------- scatter (Pareto set) ----------
function drawScatter() {
  const s = $('#scatter'), W = s.clientWidth, H = s.clientHeight;
  if (!R || R.error || W < 40) { s.innerHTML = ''; return; }
  const pts = allOpts(), small = W < 420;
  const L = small ? 58 : 96, Rm = 18, T = 14, Bm = 40;
  const xs = pts.map((p) => p.totalHours), ys = pts.map((p) => p.totalCostSar);
  const pad = (lo, hi) => { const d = (hi - lo) || hi * 0.2 || 1; return [Math.max(0, lo - d * 0.12), hi + d * 0.12]; };
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)), [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
  const X = (v) => L + (v - x0) / (x1 - x0) * (W - L - Rm), Y = (v) => H - Bm - (v - y0) / (y1 - y0) * (H - T - Bm);
  let h = `<line class="ax" x1="${L}" y1="${H - Bm}" x2="${W - Rm}" y2="${H - Bm}"/><line class="ax" x1="${L}" y1="${T}" x2="${L}" y2="${H - Bm}"/>`;
  for (const f of [0, 0.5, 1]) {
    const xv = x0 + (x1 - x0) * f, yv = y0 + (y1 - y0) * f;
    h += `<text x="${X(xv)}" y="${H - Bm + 18}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}">${fmtHours(xv)}</text>`;
    h += `<text x="${L - 8}" y="${Y(yv) + 4}" text-anchor="end">${small ? fmtSar(yv).replace(/,\d{3}(?=\D*$)/, 'k').replace('SAR ', '') : fmtSar(yv)}</text>`;
  }
  h += `<text x="${(L + W - Rm) / 2}" y="${H - 4}" text-anchor="middle">${esc(t('doorTime'))} →</text>`;
  const sorted = [...pts].sort((a, b) => (a.signature === SEL?.signature) - (b.signature === SEL?.signature));
  for (const p of sorted) {
    const on = p.signature === SEL?.signature, x = X(p.totalHours), y = Y(p.totalCostSar);
    const col = on ? 'var(--mg)' : isTruckOnly(p) ? 'var(--br)' : p.labels?.length ? 'var(--ink)' : 'var(--mut)';
    h += `<circle class="pt" data-sig="${esc(p.signature)}" cx="${x}" cy="${y}" r="${on ? 9 : 7}" fill="${col}" stroke="var(--pan)" stroke-width="2" tabindex="0" role="button" aria-label="${esc(labelsOf(p))}: ${fmtHours(p.totalHours)}, ${fmtSar(p.totalCostSar)}"/>`;
    if (!small || on) {
      const right = x < W * 0.6;
      h += `<text x="${right ? x + 12 : x - 12}" y="${y - 10}" text-anchor="${right ? 'start' : 'end'}" style="fill:${on ? 'var(--mg)' : 'var(--ink)'};font-weight:${on ? 700 : 600}">${esc(labelsOf(p))}</text>`;
    }
  }
  s.innerHTML = h;
}

// ---------- scenario compare ----------
async function renderCompare(my) {
  const box = $('#cmp');
  if (!S.cmp || !SEL) { box.innerHTML = ''; return; }
  const sc = S.sc.includes(S.cmp) ? S.sc.filter((x) => x !== S.cmp) : [...S.sc, S.cmp];
  const alt = await run(input(sc));
  if (my !== token) return;
  const obj = SEL.labels?.[0] ?? 'fastest';
  const a = alt.options.find((o) => o.labels.includes(obj));
  const scen = net.scenarios.find((s) => s.id === S.cmp);
  const head = `${t(S.sc.includes(S.cmp) ? 'toggleOff' : 'toggleOn')} ${textOf(scen.label)}`;
  if (alt.error || !a) { box.innerHTML = `<p class="note">${esc(t('cmpErr'))}</p>`; return; }
  const row = (k, lbl, f) => {
    const d = a[k] - SEL[k], cls = Math.abs(d) < 0.5 ? '' : d < 0 ? 'good' : 'bad';
    return `<tr><td>${esc(t(lbl))}</td><td class="n">${f(SEL[k])}</td><td class="n">${f(a[k])}</td><td class="n ${cls}">${Math.abs(d) < 0.5 ? '—' : (d > 0 ? '+' : '−') + f(Math.abs(d))}</td></tr>`;
  };
  box.innerHTML = `<div class="scroll"><table><thead><tr><th>${esc(labelName(obj))}</th><th>${esc(t('nowCol'))}</th><th>${esc(head)}</th><th>${esc(t('diffCol'))}</th></tr></thead><tbody>
    ${row('totalHours', 'doorTime', fmtHours)}${row('totalCostSar', 'totalCost', fmtSar)}${row('totalCo2Kg', 'co2', fmtCo2)}
    <tr><td>${esc(t('route'))}</td><td>${esc(modesOf(SEL))}</td><td>${esc(modesOf(a))}</td><td></td></tr></tbody></table></div>`;
}

// ---------- map interaction ----------
function act(id) {
  if (S.tap === 'close') S.closed = S.closed.includes(id) ? S.closed.filter((x) => x !== id) : [...S.closed, id];
  else if (S.tap === 'from') { if (id === S.to) S.to = S.from; S.from = id; }
  else { if (id === S.from) S.from = S.to; S.to = id; }
  sel = null;
  if (S.tap === 'close') buildControls();
  update();
}
function showPop(i, ev) {
  const l = SEL?.legs[i]; if (!l) return;
  const pop = $('#pop'), box = $('#mapw').getBoundingClientRect();
  pop.innerHTML = `<b>${esc(t('legMeta'))} ${i + 1}: ${esc(nodeName(N(l.from), true))} → ${esc(nodeName(N(l.to), true))}</b>
    <span>${esc(modeName(l.mode))}${l.via.length ? ` · ${esc(t('via'))} ${l.via.map((v) => esc(nodeName(N(v), true))).join(getLang() === 'ar' ? '، ' : ', ')}` : ''}</span>
    <dl><dt>${esc(t('time'))}</dt><dd class="num">${fmtHours(l.hours)}</dd><dt>${esc(t('distance'))}</dt><dd class="num">${fmtKm(l.distanceKm)}</dd>
    <dt>${esc(t('cost'))}</dt><dd class="num">${fmtSar(l.costSar)}</dd><dt>CO₂</dt><dd class="num">${fmtCo2(l.co2Kg)}</dd></dl>`;
  pop.hidden = false;
  const x = Math.min(Math.max(ev.clientX - box.left + 10, 8), box.width - pop.offsetWidth - 8);
  const y = Math.min(Math.max(ev.clientY - box.top + 10, 8), box.height - pop.offsetHeight - 8);
  pop.style.left = `${x}px`; pop.style.top = `${y}px`;
}

// ---------- export ----------
const EXPORT_CSS = `text{font-family:Overpass,Arial,sans-serif;paint-order:stroke;stroke:var(--land);stroke-linejoin:round;fill:var(--ink);font-weight:600}
.gr{stroke:var(--br);opacity:.14}.oth{fill:var(--oth);stroke:var(--ln)}.ksa{fill:var(--land);stroke:var(--br);stroke-opacity:.55}
.ed{fill:none;stroke-linecap:round;stroke-linejoin:round}.road{stroke:var(--br);stroke-width:1.6}.rail{stroke:var(--rl);stroke-width:2.4;stroke-dasharray:8 4}
.sea{stroke:var(--sl);stroke-width:1.8;stroke-dasharray:2 5}.plan{opacity:.32}.cl{stroke:var(--bad);opacity:.75}
.hl0{fill:none;stroke:var(--pan);stroke-width:10;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
.hl{fill:none;stroke:var(--mg);stroke-width:5;stroke-linecap:round;stroke-linejoin:round}.hlhit,.hit{display:none}
*{vector-effect:non-scaling-stroke}`;
function resolveVars(css) {
  const probe = document.createElement('span'); document.body.append(probe);
  const out = css.replace(/var\((--[\w-]+)\)/g, (_, v) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; });
  probe.remove();
  return out;
}
async function exportPng() {
  try {
    const svg = $('#map'), W = 1600, H = Math.round(W * proj.H / proj.W), band = 170;
    let markup = new XMLSerializer().serializeToString(svg);
    markup = markup.replace(/<svg([^>]*)>/, `<svg$1 xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><style>${resolveVars(EXPORT_CSS)}</style>`);
    markup = resolveVars(markup);
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
    await img.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H + band;
    const g = c.getContext('2d');
    g.fillStyle = resolveVars('var(--pan)'); g.fillRect(0, 0, W, H + band);
    g.drawImage(img, 0, 0, W, H);
    g.fillStyle = resolveVars('var(--ink)'); g.font = '700 40px Overpass, Arial, sans-serif'; g.direction = getLang() === 'ar' ? 'rtl' : 'ltr';
    const x = getLang() === 'ar' ? W - 40 : 40;
    g.fillText(`${nodeName(N(S.from))} → ${nodeName(N(S.to))}`, x, H + 60);
    g.font = '500 30px Overpass, Arial, sans-serif';
    if (SEL) g.fillText(`${labelsOf(SEL)}: ${fmtHours(SEL.totalHours)} · ${fmtSar(SEL.totalCostSar)} · ${fmtCo2(SEL.totalCo2Kg)} CO₂ · ${modesOf(SEL)}`, x, H + 110);
    g.fillStyle = resolveVars('var(--mut)'); g.font = '400 22px Overpass, Arial, sans-serif';
    g.fillText(`Wasl · ${t('pill')}`, x, H + 150);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `wasl-${S.from}-${S.to}.png`;
    document.body.append(a); a.click(); a.remove();
    $('#msg').textContent = t('exported');
  } catch { $('#msg').textContent = t('pngFail'); }
}

function summary() {
  if (!SEL) return '';
  const lines = [`Wasl — ${nodeName(N(S.from))} → ${nodeName(N(S.to))} · ${S.teu} TEU ${textOf(net.cargo[S.cargo].name)}`,
    `${labelsOf(SEL)}: ${fmtHours(SEL.totalHours)} · ${fmtSar(SEL.totalCostSar)} · ${fmtCo2(SEL.totalCo2Kg)} CO2`,
    ...SEL.legs.map((l) => `- ${modeName(l.mode)}: ${nodeName(N(l.from))} → ${nodeName(N(l.to))}, ${fmtKm(l.distanceKm)}, ${fmtHours(l.hours)}`)];
  if (R.truckOnly && R.truckOnly.signature !== SEL.signature) lines.push(`${t('truckOnly')}: ${fmtHours(R.truckOnly.totalHours)} · ${fmtSar(R.truckOnly.totalCostSar)} · ${fmtCo2(R.truckOnly.totalCo2Kg)} CO2`);
  if (S.sc.length) lines.push(`${t('scenarios')}: ${S.sc.map((id) => textOf(net.scenarios.find((s) => s.id === id).label)).join(', ')}`);
  lines.push(location.href);
  return lines.join('\n');
}

// ---------- events ----------
$('#map').addEventListener('click', (ev) => {
  const leg = ev.target.closest('[data-leg]'); if (leg) { showPop(+leg.dataset.leg, ev); return; }
  const n = ev.target.closest('[data-id]'); if (n) act(n.dataset.id);
});
$('#map').addEventListener('keydown', (ev) => { const n = ev.target.closest('[data-id]'); if (n && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); act(n.dataset.id); } });
document.addEventListener('click', (ev) => { if (!ev.target.closest('#pop,[data-leg]')) $('#pop').hidden = true; });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') $('#pop').hidden = true; });
$('#from').addEventListener('change', (e) => { S.from = e.target.value; if (S.from === S.to) S.to = net.nodes.find((n) => n.id !== S.from).id; sel = null; update(); });
$('#to').addEventListener('change', (e) => { S.to = e.target.value; sel = null; update(); });
$('#swap').addEventListener('click', () => { [S.from, S.to] = [S.to, S.from]; sel = null; update(); });
$('#cargo').addEventListener('change', (e) => { S.cargo = e.target.value; sel = null; update(); });
$('#teu').addEventListener('change', (e) => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 5000) { S.teu = v; update(); } });
$('#dwell').addEventListener('input', (e) => { S.dwell = +e.target.value; update(); });
$('#scs').addEventListener('click', (e) => { const b = e.target.closest('[data-sc]'); if (!b) return; const id = b.dataset.sc; S.sc = S.sc.includes(id) ? S.sc.filter((x) => x !== id) : [...S.sc, id]; sel = null; update(); });
$('#today').addEventListener('click', () => { S.sc = [...TODAY]; sel = null; update(); });
const showTab = (tab) => { S.tab = tab; syncControls(); persist(); if (tab === 'trade') drawScatter(); };
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
$('#tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const tabs = [...document.querySelectorAll('#tabs [data-tab]')], i = tabs.findIndex((b) => b.dataset.tab === S.tab);
  const dir = (e.key === 'ArrowRight') === (getLang() !== 'ar') ? 1 : -1;
  const next = tabs.at((i + dir + tabs.length) % tabs.length); showTab(next.dataset.tab); next.focus();
});
$('#tap').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.tap = b.dataset.v; syncControls(); persist(); } });
$('#reset').addEventListener('click', () => { S.sc = []; S.closed = []; sel = null; buildControls(); update(); });
$('#opts').addEventListener('click', (e) => { const b = e.target.closest('.opt'); if (b) { sel = b.dataset.sig; SEL = allOpts().find((o) => o.signature === sel); render(); renderCompare(token); } });
const pickPoint = (el) => { sel = el.dataset.sig; SEL = allOpts().find((o) => o.signature === sel); render(); renderCompare(token); };
$('#scatter').addEventListener('click', (e) => { const p = e.target.closest('.pt'); if (p) pickPoint(p); });
$('#scatter').addEventListener('keydown', (e) => { const p = e.target.closest('.pt'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickPoint(p); } });
$('#cmpSel').addEventListener('change', (e) => { S.cmp = e.target.value; persist(); renderCompare(token); });
$('#asm').addEventListener('change', (e) => {
  const i = e.target.closest('input'); if (!i) return;
  const v = +i.value; if (!(v > 0) && i.dataset.p !== 'switchHours' && i.dataset.p !== 'switchHandlingSar') return;
  S.ov = { ...S.ov, [i.dataset.m]: { ...(S.ov[i.dataset.m] ?? {}), [i.dataset.p]: v } };
  update();
});
$('#asmReset').addEventListener('click', () => { S.ov = {}; renderData(); update(); });
$('#q').addEventListener('input', (e) => { query = e.target.value; fillPlaces(); });
$('#theme').addEventListener('click', () => { S.theme = { auto: 'light', light: 'dark', dark: 'auto' }[S.theme] ?? 'auto'; applyTheme(); persist(); render(); });
$('#realBtn').addEventListener('click', toggleReal);
$('#lang').addEventListener('click', () => { S.lang = S.lang === 'ar' ? 'en' : 'ar'; buildControls(); badge(); render(); persist(); renderCompare(token); });
$('#copy').addEventListener('click', () => copyText(summary()));
$('#share').addEventListener('click', () => copyText(location.href));
$('#png').addEventListener('click', exportPng);
$('#pdf').addEventListener('click', () => { try { window.print(); } catch {} });
$('#save').addEventListener('click', async () => {
  try {
    const { code } = await apiSavePlan(input());
    await copyText(`${location.origin}${location.pathname}#plan=${encodeURIComponent(code)}`, t('saved'));
  } catch { $('#msg').textContent = t('saveFail'); }
});
addEventListener('hashchange', () => { if (location.hash !== lastHash) { readHash(); buildControls(); sel = null; update(); } });

const mapRO = new ResizeObserver(() => { if (R) renderMap(); });
mapRO.observe($('#map'));
const scRO = new ResizeObserver(() => drawScatter());
scRO.observe($('#scatter'));

// ---------- start ----------
const planCode = readHash();
buildControls();
useApi = await apiHealthy();
badge();
if (planCode && useApi) {
  try { const saved = await apiLoadPlan(planCode); const i = saved.input;
    Object.assign(S, { from: i.from, to: i.to, cargo: i.cargo, teu: i.teu, dwell: i.dwellHours, sc: i.scenarios ?? [], closed: i.closedNodes ?? [], ov: i.modeOverrides ?? {} });
    buildControls();
  } catch { $('#msg').textContent = t('saveFail'); }
}
update();
