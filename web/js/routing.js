// Wasl routing engine (browser + Node). Mirrors src/Wasl.Routing/Planner.cs — keep the two in step.
// Dijkstra over states (node, arrival mode) so a mode change can carry a handling penalty.

export const OBJECTIVES = [
  { key: 'time', label: 'fastest' },
  { key: 'cost', label: 'cheapest' },
  { key: 'co2', label: 'greenest' },
];

export function prepareNetwork(raw) {
  const byId = Object.fromEntries(raw.nodes.map((n) => [n.id, n]));
  const adj = new Map(raw.nodes.map((n) => [n.id, []]));
  for (const e of raw.edges) {
    if (!byId[e.a] || !byId[e.b]) throw new Error(`Edge ${e.id} references a missing node`);
    adj.get(e.a).push(e);
    adj.get(e.b).push(e);
  }
  return { ...raw, byId, adj };
}

class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item, pri) {
    const a = this.a; a.push({ item, pri });
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p].pri <= a[i].pri) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && a[l].pri < a[m].pri) m = l;
        if (r < a.length && a[r].pri < a[m].pri) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

export function normalizeInput(net, input) {
  return {
    from: input.from, to: input.to,
    cargo: net.cargo[input.cargo] ? input.cargo : 'dry',
    teu: Math.max(1, Math.round(+input.teu || 1)),
    dwellHours: Math.max(0, +(input.dwellHours ?? 72)),
    scenarios: (input.scenarios ?? []).filter((id) => net.scenarios.some((s) => s.id === id)),
    closedNodes: input.closedNodes ?? [],
    modeOverrides: input.modeOverrides ?? {},
  };
}

function context(net, inp) {
  const active = net.scenarios.filter((s) => inp.scenarios.includes(s.id));
  const openTags = new Set(active.flatMap((s) => s.openPlannedTags ?? []));
  const closeTags = new Set(active.flatMap((s) => s.closeEdgeTags ?? []));
  const delays = {};
  for (const s of active) for (const [k, v] of Object.entries(s.nodeDelayHours ?? {})) delays[k] = (delays[k] ?? 0) + v;
  const modes = {};
  for (const m of Object.keys(net.modes)) modes[m] = { ...net.modes[m], ...(inp.modeOverrides[m] ?? {}) };
  const closed = new Set(inp.closedNodes);
  return { openTags, closeTags, delays, modes, closed, cargo: net.cargo[inp.cargo] };
}

export function edgeUsable(e, ctx, roadOnly = false) {
  if (roadOnly && e.mode !== 'road') return false;
  if (e.mode === 'rail' && !ctx.cargo.allowRail) return false;
  if (e.status === 'planned' && !(e.tags ?? []).some((t) => ctx.openTags.has(t))) return false;
  if ((e.tags ?? []).some((t) => ctx.closeTags.has(t))) return false;
  return !ctx.closed.has(e.a) && !ctx.closed.has(e.b);
}

export function originDwell(net, inp, ctx) {
  const t = net.byId[inp.from].type;
  const base = t === 'seaport' ? inp.dwellHours : t === 'city' ? 2 : inp.dwellHours / 2;
  return base + (ctx.delays[inp.from] ?? 0);
}

function stepCost(e, arrivalMode, ctx) {
  const md = ctx.modes[e.mode], cg = ctx.cargo, sw = e.mode !== arrivalMode;
  const speed = md.speedKmh * (e.mode === 'road' ? cg.roadSpeedFactor : 1);
  const hours = (e.distanceKm / speed) * md.restFactor
    + (sw ? md.switchHours + (e.mode === 'sea' ? cg.seaExtraHours : 0) : 0);
  const cost = e.distanceKm * md.costPerTeuKm * cg.costFactor + (sw ? md.switchHandlingSar : 0);
  const co2 = e.distanceKm * md.co2KgPerTeuKm;
  return { hours, cost, co2 };
}

function shortest(net, inp, ctx, weight, roadOnly) {
  const start = `${inp.from}|`;
  const best = new Map([[start, 0]]), prev = new Map(), acc = new Map([[start, { h: originDwell(net, inp, ctx), c: 0, co: 0 }]]);
  const done = new Set(), heap = new MinHeap();
  heap.push(start, 0);
  while (heap.size) {
    const { item: u } = heap.pop();
    if (done.has(u)) continue; done.add(u);
    const [n, m] = u.split('|');
    if (n === inp.to) return buildOption(net, inp, u, prev, acc.get(u));
    const a = acc.get(u);
    for (const e of net.adj.get(n)) {
      if (!edgeUsable(e, ctx, roadOnly)) continue;
      const v = e.a === n ? e.b : e.a, key = `${v}|${e.mode}`;
      if (done.has(key)) continue;
      const s = stepCost(e, m, ctx);
      s.hours += ctx.delays[v] ?? 0;
      const nd = best.get(u) + weight(s) + s.hours * 1e-4;
      if (!best.has(key) || nd < best.get(key)) {
        best.set(key, nd);
        prev.set(key, { u, e, from: n, to: v, mode: e.mode, ...s });
        acc.set(key, { h: a.h + s.hours, c: a.c + s.cost, co: a.co + s.co2 });
        heap.push(key, nd);
      }
    }
  }
  return null;
}

function buildOption(net, inp, key, prev, tot) {
  const steps = [];
  while (prev.has(key)) { const p = prev.get(key); steps.unshift(p); key = p.u; }
  const legs = [];
  for (const s of steps) {
    const l = legs.at(-1);
    if (l && l.mode === s.mode) {
      l.via.push(s.from); l.to = s.to; l.distanceKm += s.e.distanceKm; l.hours += s.hours; l.costSar += s.cost * inp.teu; l.co2Kg += s.co2 * inp.teu;
    } else {
      legs.push({ mode: s.mode, from: s.from, to: s.to, via: [], distanceKm: s.e.distanceKm, hours: s.hours, costSar: s.cost * inp.teu, co2Kg: s.co2 * inp.teu });
    }
  }
  return {
    signature: steps.map((s) => `${s.e.id}>${s.to}`).join(','),
    labels: [],
    totalHours: tot.h,
    totalCostSar: tot.c * inp.teu,
    totalCo2Kg: tot.co * inp.teu,
    distanceKm: steps.reduce((x, s) => x + s.e.distanceKm, 0),
    legs,
    steps: steps.map((s) => ({ edgeId: s.e.id, from: s.from, to: s.to, mode: s.mode })),
  };
}

export function planRoutes(net, rawInput) {
  const inp = normalizeInput(net, rawInput);
  const out = { input: inp, options: [], truckOnly: null, pareto: [], warnings: [], dwellHours: 0, error: null };
  if (!net.byId[inp.from] || !net.byId[inp.to]) { out.error = 'unknown-node'; return out; }
  const ctx = context(net, inp);
  out.dwellHours = originDwell(net, inp, ctx);
  if (inp.from === inp.to) { out.error = 'same-node'; return out; }
  if (ctx.closed.has(inp.from) || ctx.closed.has(inp.to)) { out.error = 'closed-endpoint'; return out; }

  const weights = { time: (s) => s.hours, cost: (s) => s.cost, co2: (s) => s.co2 };
  for (const { key, label } of OBJECTIVES) {
    const r = shortest(net, inp, ctx, weights[key], false);
    if (!r) continue;
    const ex = out.options.find((o) => o.signature === r.signature);
    if (ex) ex.labels.push(label); else { r.labels = [label]; out.options.push(r); }
  }
  if (!out.options.length) { out.error = 'no-route'; return out; }
  out.truckOnly = shortest(net, inp, ctx, weights.time, true);

  // Pareto set (time vs cost) by sweeping a weighted sum of normalised time and cost.
  const f = out.options.find((o) => o.labels.includes('fastest'));
  const tRef = Math.max(f.totalHours, 1), cRef = Math.max(f.totalCostSar / inp.teu, 1);
  const seen = new Map();
  for (let i = 0; i <= 20; i++) {
    const al = i / 20;
    const r = shortest(net, inp, ctx, (s) => al * s.hours / tRef + (1 - al) * s.cost / cRef, false);
    if (r && !seen.has(r.signature)) seen.set(r.signature, r);
  }
  for (const o of [...out.options, ...(out.truckOnly ? [out.truckOnly] : [])]) if (!seen.has(o.signature)) seen.set(o.signature, o);
  const all = [...seen.values()];
  out.pareto = all
    .filter((a) => !all.some((b) => b !== a && b.totalHours <= a.totalHours && b.totalCostSar <= a.totalCostSar && (b.totalHours < a.totalHours || b.totalCostSar < a.totalCostSar)))
    .sort((a, b) => a.totalHours - b.totalHours)
    .map((o) => out.options.find((x) => x.signature === o.signature) ?? o);

  const cg = net.cargo[inp.cargo];
  if (cg.maxDwellHours && out.dwellHours > cg.maxDwellHours) out.warnings.push('reefer-dwell');
  if (!cg.allowRail) out.warnings.push('no-rail-for-cargo');
  return out;
}
