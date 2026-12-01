// Inflow performance relationships (IPR). Field units: psig, STB/day.
// Equations follow Lecture 3 "Reservoir deliverability: predicting IPR of oil wells
// using empirical models" (Vogel, Wiggins, Standing, Fetkovich) plus the Darcy
// pseudo-steady-state productivity index.

export const vogelD = (x) => 1 - 0.2 * x - 0.8 * x * x;          // Vogel dimensionless rate
export const wigginsD = (x) => 1 - 0.52 * x - 0.48 * x * x;      // Wiggins (oil)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const MODELS = [
  { id: 'pi', name: 'Constant PI (straight line)', short: 'Constant PI' },
  { id: 'vogel', name: 'Vogel (saturated)', short: 'Vogel' },
  { id: 'composite', name: 'Vogel composite (undersaturated, Beggs)', short: 'Vogel composite' },
  { id: 'wiggins', name: 'Wiggins', short: 'Wiggins' },
  { id: 'standing', name: 'Standing (flow efficiency / skin)', short: 'Standing FE' },
  { id: 'fetkovich', name: 'Fetkovich (C, n)', short: 'Fetkovich' },
  { id: 'darcy', name: 'Darcy PSS + Vogel below pb', short: 'Darcy + Vogel' },
];

/** Flow efficiency from skin (lecture, Standing): FE = ln(0.472 re/rw) / [ln(0.472 re/rw) + S] */
export const flowEfficiency = (p) => {
  const L = Math.log(0.472 * p.re / p.rw);
  return L / (L + p.skin);
};
/** Darcy PSS productivity index (lecture, Fetkovich case 1) */
export const darcyJ = (p) => (0.00708 * p.k * p.h) / (p.muo * p.Bo * (Math.log(p.re / p.rw) - 0.75 + p.skin));

/**
 * Build one IPR model. Returns { q(pwf), qmax, info, valid(pwf) }.
 * p: { pr, pb, pwfTest, qTest, J, useTestJ, n, skin, re, rw, k, h, muo, Bo }
 */
export function buildIPR(id, p) {
  const pr = p.pr, pb = Math.min(p.pb, p.pr);
  const xT = p.pwfTest / pr;
  switch (id) {
    case 'pi': {
      const J = p.useTestJ ? p.qTest / (pr - p.pwfTest) : p.J;
      return { id, J, qmax: J * pr, q: (pwf) => J * (pr - pwf), info: { J } };
    }
    case 'vogel': {
      const qmax = p.qTest / vogelD(xT);
      return { id, qmax, q: (pwf) => qmax * vogelD(pwf / pr), info: { qmax, x: xT, D: vogelD(xT) } };
    }
    case 'wiggins': {
      const qmax = p.qTest / wigginsD(xT);
      return { id, qmax, q: (pwf) => qmax * wigginsD(pwf / pr), info: { qmax, x: xT, D: wigginsD(xT) } };
    }
    case 'composite':
    case 'darcy': {
      let J, testCase;
      if (id === 'darcy') { J = darcyJ(p); testCase = 'darcy'; }
      else if (p.pwfTest >= pb) { J = p.qTest / (pr - p.pwfTest); testCase = 'above'; }
      else { J = p.qTest / ((pr - pb) + (pb / 1.8) * vogelD(p.pwfTest / pb)); testCase = 'below'; }
      const qb = J * (pr - pb);
      const qmax = qb + J * pb / 1.8;
      const q = (pwf) => (pwf >= pb ? J * (pr - pwf) : qb + (J * pb / 1.8) * vogelD(pwf / pb));
      return { id, J, qb, qmax, q, info: { J, qb, qmax, testCase, pb } };
    }
    case 'standing': {
      // Standing's flow-efficiency curves: pwf' = pr − FE (pr − pwf), q/qmax(FE=1) = Vogel(pwf'/pr)
      const FE = flowEfficiency(p);
      const xp = (pwf) => 1 - FE * (1 - pwf / pr);
      const qmax1 = p.qTest / vogelD(xp(p.pwfTest));
      // FE > 1: the curve is only defined down to pwf' = 0
      const pwfMin = FE > 1 ? pr * (1 - 1 / FE) : 0;
      const q = (pwf) => qmax1 * vogelD(Math.max(0, xp(Math.max(pwf, pwfMin))));
      return { id, FE, qmax1, qmax: q(0), pwfMin, q, info: { FE, qmax1, xTest: xp(p.pwfTest), pwfMin } };
    }
    case 'fetkovich': {
      if (pr > pb + 1e-9) {
        // Case 3 (pr > pb): linear above pb, J[(pb² − pwf²)/(2pb) + (pr − pb)] below
        const J = p.pwfTest >= pb ? p.qTest / (pr - p.pwfTest) : p.qTest / ((pb * pb - p.pwfTest * p.pwfTest) / (2 * pb) + (pr - pb));
        const q = (pwf) => (pwf >= pb ? J * (pr - pwf) : J * ((pb * pb - pwf * pwf) / (2 * pb) + (pr - pb)));
        return { id, J, qmax: q(0), q, info: { J, case: 3 } };
      }
      const C = p.qTest / Math.pow(pr * pr - p.pwfTest * p.pwfTest, p.n);
      const q = (pwf) => C * Math.pow(Math.max(pr * pr - pwf * pwf, 0), p.n);
      return { id, C, qmax: q(0), q, info: { C, n: p.n, case: 2 } };
    }
    default: throw new Error('unknown IPR ' + id);
  }
}

/** Sample an IPR curve: arrays of pwf (psig) and q (STB/d). */
export function sampleIPR(model, pr, n = 160) {
  const pwf = [], q = [];
  const lo = model.pwfMin || 0;
  for (let i = 0; i <= n; i++) {
    const pw = pr - (pr - lo) * i / n;
    pwf.push(pw); q.push(Math.max(0, model.q(pw)));
  }
  return { pwf, q };
}

/** Inverse: pwf that gives rate q (bisection; q decreases with pwf). */
export function pwfAt(model, pr, q) {
  let lo = model.pwfMin || 0, hi = pr;
  if (q >= model.q(lo)) return null;
  for (let i = 0; i < 60; i++) {
    const m = 0.5 * (lo + hi);
    if (model.q(m) > q) lo = m; else hi = m;
  }
  return 0.5 * (lo + hi);
}

/** Future IPR (lecture: 1st approximation, Fetkovich, Standing). Returns a Vogel-type model at prf. */
export function futureIPR(method, p, prf) {
  const prp = p.pr;
  const r = prf / prp;
  if (method === 'fetkovichC') {
    const base = buildIPR('fetkovich', { ...p, pb: Math.max(p.pb, p.pr) }); // saturated C, n form
    const Cf = base.C * r;
    const q = (pwf) => Cf * Math.pow(Math.max(prf * prf - pwf * pwf, 0), p.n);
    return { id: 'future', qmax: q(0), q, info: { Cp: base.C, Cf, r } };
  }
  const qmaxP = p.qTest / vogelD(p.pwfTest / prp);
  let qmaxF, info;
  if (method === 'first') { qmaxF = qmaxP * r * (0.2 + 0.8 * r); info = { qmaxP, qmaxF, r }; }
  else if (method === 'fetkovich') { qmaxF = qmaxP * Math.pow(r, 3); info = { qmaxP, qmaxF, r }; }
  else { // Standing J*: J*f = J*p · (kro/μoBo)f/(kro/μoBo)p
    const Jsp = 1.8 * qmaxP / prp;
    const Jsf = Jsp * p.moRatio;
    qmaxF = Jsf * prf / 1.8; info = { qmaxP, Jsp, Jsf, qmaxF, r };
  }
  return { id: 'future', qmax: qmaxF, q: (pwf) => qmaxF * vogelD(pwf / prf), info };
}
