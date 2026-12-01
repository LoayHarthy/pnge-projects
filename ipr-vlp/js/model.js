// Ties IPR and VLP together: curves, operating points, sensitivity families.
import { MODELS, buildIPR, sampleIPR, pwfAt, futureIPR, flowEfficiency, darcyJ } from './ipr.js?v=4';
import { vlpCurve, vlpPoint, gradientCurves, traverse, interpP, standingPb, nearestChart } from './vlp.js?v=4';

export const SENS = {
  none: { label: 'None', unit: '' },
  tid: { label: 'Tubing ID', unit: 'in', vals: '1.995, 2.441, 2.992', side: 'vlp' },
  pwh: { label: 'Wellhead pressure', unit: 'psig', vals: '50, 150, 300, 500', side: 'vlp' },
  gor: { label: 'Producing GOR', unit: 'scf/STB', vals: '200, 400, 800, 1500', side: 'vlp' },
  wc: { label: 'Water cut', unit: 'fraction', vals: '0, 0.3, 0.6, 0.9', side: 'vlp' },
  depth: { label: 'Well depth', unit: 'ft', vals: '6000, 8000, 10000', side: 'vlp' },
  skin: { label: 'Skin (Standing / Darcy)', unit: '–', vals: '-2, 0, 5, 10', side: 'ipr' },
  pr: { label: 'Reservoir pressure', unit: 'psig', vals: '4000, 3500, 3000, 2500', side: 'ipr' },
};

export function fluidOf(P) { return { api: P.api, gg: P.gg, gw: P.gw, gor: P.gor, wc: P.wc }; }
export function wellOf(P) { return { id: P.tid, rough: P.rough, depth: P.depth, pwh: P.pwh, Ts: P.Ts, gradT: (P.Tb - P.Ts) / P.depth }; }

/** Operating point: highest-rate crossing of IPR and VLP (the stable one). */
export function operatingPoint(model, pr, vlp) {
  if (!vlp.length) return null;
  const qHi = Math.min(model.qmax, vlp[vlp.length - 1].q);
  const qLo = vlp[0].q;
  const vAt = (q) => {
    for (let i = 1; i < vlp.length; i++) if (vlp[i].q >= q) {
      const t = (q - vlp[i - 1].q) / (vlp[i].q - vlp[i - 1].q);
      return vlp[i - 1].pwf + t * (vlp[i].pwf - vlp[i - 1].pwf);
    }
    return vlp[vlp.length - 1].pwf;
  };
  const d = (q) => { const pi = pwfAt(model, pr, q); return pi === null ? -1e9 : pi - vAt(q); };
  let best = null;
  const N = 300;
  let qa = qLo, da = d(qa);
  for (let i = 1; i <= N; i++) {
    const qb = qLo + (qHi - qLo) * i / N;
    const db = d(qb);
    if (da >= 0 && db < 0) {
      let a = qa, b = qb;
      for (let k = 0; k < 50; k++) { const m = 0.5 * (a + b); if (d(m) >= 0) a = m; else b = m; }
      best = { q: 0.5 * (a + b), pwf: vAt(0.5 * (a + b)) };
    }
    qa = qb; da = db;
  }
  return best;
}

function vlpRates(qmax) {
  const top = Math.max(qmax * 1.12, 60);
  const lo = Math.max(5, top * 0.015);
  const n = 30;
  const r = [];
  for (let i = 0; i < n; i++) r.push(lo + (top - lo) * Math.pow(i / (n - 1), 1.15));
  return r;
}

function iprParams(P, over = {}) {
  return {
    pr: P.pr, pb: P.pb, pwfTest: Math.min(P.pwfTest, P.pr - 1), qTest: P.qTest, J: P.J, useTestJ: P.useTestJ,
    n: P.n, skin: P.skin, re: P.re, rw: P.rw, k: P.k, h: P.h, muo: P.muo, Bo: P.Bo, moRatio: P.moRatio, ...over,
  };
}

/** Integrate hydrostatic / friction parts of a traverse between two depths. */
function parts(curve, z0, z1) {
  let el = 0, fr = 0;
  for (let i = 1; i < curve.z.length; i++) {
    const a = Math.max(z0, curve.z[i - 1]), b = Math.min(z1, curve.z[i]);
    if (b <= a) continue;
    const s = curve.st[i];
    el += s.elev * (b - a); fr += s.fric * (b - a);
  }
  return { el, fr };
}

export function compute(P, selected) {
  const ip = iprParams(P);
  const models = selected.map((id) => {
    const m = buildIPR(id, ip);
    return { ...m, meta: MODELS.find((x) => x.id === id), curve: sampleIPR(m, ip.pr) };
  });
  let future = null;
  if (P.futOn) {
    const fm = futureIPR(P.futMethod, ip, Math.min(P.prf, P.pr));
    future = { ...fm, prf: Math.min(P.prf, P.pr), curve: sampleIPR(fm, Math.min(P.prf, P.pr)) };
  }
  const f = fluidOf(P), w = wellOf(P);
  const qmaxAll = Math.max(...models.map((m) => m.qmax), P.qc * 1.05, 50);
  const opts = { method: P.corr, vlpMethod: P.vlpMethod };
  const vlp = vlpCurve(f, w, vlpRates(qmaxAll), opts).map((v) => {
    const z0 = P.vlpMethod === 'direct' ? 0 : v.zeq, z1 = v.ztot;
    const pp = parts(v.curve, z0, z1);
    return { q: v.q, pwf: v.pwf, zeq: v.zeq, ztot: v.ztot, el: pp.el, fr: pp.fr, acc: Math.max(0, v.pwf - P.pwh - pp.el - pp.fr) };
  });
  for (const m of models) m.op = operatingPoint(m, ip.pr, vlp);
  if (future) future.op = operatingPoint(future, future.prf, vlp);

  // construction rate: chart method + real-well traverse for holdup
  const cons = vlpPoint(f, w, P.qc, { method: P.corr, vlpMethod: 'chart' });
  const real = traverse(f, w, P.qc, P.pwh + 14.7, (z) => z >= w.depth, P.corr);
  const famRates = [...new Set([P.qc, ...[0.25, 0.5, 1, 2, 3].map((k) => Math.round(qmaxAll * k / 3 / 10) * 10).filter((q) => q > 0)])].sort((a, b) => a - b);
  const maxDepth = Math.min(30000, Math.max(cons.ztot + 1000, w.depth + 2000));
  const family = gradientCurves(f, w, famRates, maxDepth, P.corr);

  const op0 = models[0] ? models[0].op : null;
  let bottom = null;
  if (op0) {
    const tr = traverse(f, w, op0.q, P.pwh + 14.7, (z) => z >= w.depth, P.corr);
    bottom = tr.st[tr.st.length - 1];
  }

  return {
    P, f, w, ip, models, future, vlp, cons, real, family, maxDepth, bottom,
    glr: P.gor * (1 - P.wc), pbStanding: standingPb(f, P.Tb) - 14.7,
    FE: flowEfficiency(ip), Jdarcy: darcyJ(ip), chart: nearestChart(w, P.qc), interpP,
  };
}

/** Sensitivity family: re-run the VLP or the IPR for a list of values. */
export function sensitivity(P, selected, key, values) {
  const S = SENS[key];
  if (!S || key === 'none' || !values.length) return null;
  const out = [];
  for (const v of values) {
    const Q = { ...P, [key]: v };
    if (key === 'pr') { Q.pwfTest = Math.min(P.pwfTest, v - 1); }
    const ip = iprParams(Q);
    const id = selected[0];
    const m = buildIPR(id, ip);
    const f = fluidOf(Q), w = wellOf(Q);
    const vlp = vlpCurve(f, w, vlpRates(Math.max(m.qmax, P.qc)), { method: P.corr, vlpMethod: P.vlpMethod }).map((x) => ({ q: x.q, pwf: x.pwf }));
    out.push({ v, side: S.side, model: m, ipr: sampleIPR(m, ip.pr), vlp, op: operatingPoint(m, ip.pr, vlp) });
  }
  return { key, S, out };
}
