import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { prepareNetwork, planRoutes } from '../../web/js/routing.js';

const net = prepareNetwork(JSON.parse(await readFile(new URL('../../web/data/network.json', import.meta.url), 'utf8')));
const base = { from: 'JED', to: 'DMM', cargo: 'dry', teu: 20, dwellHours: 36 };
const fastest = (r) => r.options.find((o) => o.labels.includes('fastest'));
const usesTag = (o, tag) => o.steps.some((s) => net.edges.find((e) => e.id === s.edgeId).tags.includes(tag));

test('no route when the origin is closed', () => {
  const r = planRoutes(net, { ...base, closedNodes: ['JED'] });
  assert.equal(r.error, 'closed-endpoint');
  assert.equal(r.options.length, 0);
});

test('same origin and destination is rejected', () => {
  assert.equal(planRoutes(net, { ...base, to: 'JED' }).error, 'same-node');
});

test('the Landbridge cuts Jeddah to Dammam cost and CO2', () => {
  const off = planRoutes(net, base), on = planRoutes(net, { ...base, scenarios: ['landbridge'] });
  const cheapest = (r) => r.options.find((o) => o.labels.includes('cheapest'));
  assert.ok(cheapest(on).totalCostSar < cheapest(off).totalCostSar);
  assert.ok(cheapest(on).totalHours < cheapest(off).totalHours);
  assert.ok(usesTag(cheapest(on), 'landbridge'));
});

test('planned edges stay closed without the Landbridge scenario', () => {
  for (const o of planRoutes(net, base).options) assert.ok(!usesTag(o, 'landbridge'));
});

test('the Red Sea scenario removes the peninsula sea route', () => {
  const before = planRoutes(net, base);
  assert.ok(before.options.some((o) => usesTag(o, 'bab-el-mandeb')));
  const after = planRoutes(net, { ...base, scenarios: ['red-sea'] });
  for (const o of [...after.options, ...after.pareto]) assert.ok(!usesTag(o, 'bab-el-mandeb'));
});

test('legs add up to the totals', () => {
  const r = planRoutes(net, { ...base, scenarios: ['landbridge'] });
  for (const o of r.options) {
    const h = o.legs.reduce((x, l) => x + l.hours, 0) + r.dwellHours;
    const c = o.legs.reduce((x, l) => x + l.costSar, 0);
    const d = o.legs.reduce((x, l) => x + l.distanceKm, 0);
    assert.ok(Math.abs(h - o.totalHours) < 1e-6);
    assert.ok(Math.abs(c - o.totalCostSar) < 1e-6);
    assert.equal(d, o.distanceKm);
  }
});

test('truck-only uses road only and the fastest is never slower', () => {
  const r = planRoutes(net, base);
  assert.ok(r.truckOnly.legs.every((l) => l.mode === 'road'));
  assert.ok(fastest(r).totalHours <= r.truckOnly.totalHours + 1e-9);
});

test('out-of-gauge cargo never uses rail', () => {
  const r = planRoutes(net, { ...base, cargo: 'oog', scenarios: ['landbridge'] });
  for (const o of r.options) assert.ok(o.legs.every((l) => l.mode !== 'rail'));
  assert.ok(r.warnings.includes('no-rail-for-cargo'));
});

test('reefer warns when dwell is over 72 h', () => {
  assert.ok(planRoutes(net, { ...base, cargo: 'reefer', dwellHours: 96 }).warnings.includes('reefer-dwell'));
  assert.ok(!planRoutes(net, { ...base, cargo: 'reefer', dwellHours: 36 }).warnings.includes('reefer-dwell'));
});

test('Jeddah congestion adds 48 h at a Jeddah origin', () => {
  const a = planRoutes(net, base), b = planRoutes(net, { ...base, scenarios: ['jeddah-congestion'] });
  assert.equal(b.dwellHours - a.dwellHours, 48);
});

test('the Pareto set has no dominated routes', () => {
  const p = planRoutes(net, { ...base, scenarios: ['landbridge'] }).pareto;
  assert.ok(p.length >= 1);
  for (const a of p) for (const b of p) if (a !== b)
    assert.ok(!(b.totalHours <= a.totalHours && b.totalCostSar <= a.totalCostSar && (b.totalHours < a.totalHours || b.totalCostSar < a.totalCostSar)));
});

test('identical routes share one card with combined labels', () => {
  const r = planRoutes(net, base);
  const sigs = r.options.map((o) => o.signature);
  assert.equal(new Set(sigs).size, sigs.length);
  assert.equal(r.options.flatMap((o) => o.labels).length, 3);
});

test('closing Hormuz removes the sea route into the Gulf', () => {
  const r = planRoutes(net, { ...base, scenarios: ['hormuz'] });
  for (const o of [...r.options, ...r.pareto]) assert.ok(!usesTag(o, 'hormuz'));
  assert.ok(r.options.length > 0);
});
