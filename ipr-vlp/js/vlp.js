// Vertical lift performance (VLP) from pressure traverses.
// Multiphase pressure gradient: Beggs & Brill (1973) with the Payne et al. holdup correction,
// or a no-slip homogeneous model for comparison. Black-oil PVT from standard correlations:
// Standing (Rs, Bo, pb), Beggs–Robinson (oil viscosity), Brill–Beggs explicit Z with
// Sutton pseudo-criticals, Lee–Gonzalez–Eakin (gas viscosity), Baker–Swerdloff (surface tension).
// Field units: psia inside this module, ft, in, °F, STB/d, scf/STB.

const G = 32.174;
const PSC = 14.7;

export function pvt(f, p, T) {
  // p psia, T °F
  const go = 141.5 / (131.5 + f.api);
  const TR = T + 460;
  // Standing solution GOR, capped at the producing GOR (above the bubble point)
  const rsStanding = f.gg * Math.pow((p / 18.2 + 1.4) * Math.pow(10, 0.0125 * f.api - 0.00091 * T), 1.2048);
  const Rs = Math.min(rsStanding, f.gor);
  const Bo = 0.9759 + 0.00012 * Math.pow(Rs * Math.sqrt(f.gg / go) + 1.25 * T, 1.2);
  const rhoO = (62.4 * go + 0.0136 * Rs * f.gg) / Bo;                       // lbm/ft³
  // Beggs–Robinson
  const x = Math.pow(10, 3.0324 - 0.02023 * f.api) * Math.pow(T, -1.163);
  const muOD = Math.pow(10, x) - 1;
  const muO = 10.715 * Math.pow(Rs + 100, -0.515) * Math.pow(muOD, 5.44 * Math.pow(Rs + 150, -0.338));
  // gas: Sutton pseudo-criticals + Brill–Beggs explicit Z
  const Tpc = 169.2 + 349.5 * f.gg - 74.0 * f.gg * f.gg;
  const Ppc = 756.8 - 131.07 * f.gg - 3.6 * f.gg * f.gg;
  const Tpr = TR / Tpc, Ppr = p / Ppc;
  const A = 1.39 * Math.sqrt(Math.max(Tpr - 0.92, 1e-6)) - 0.36 * Tpr - 0.101;
  const B = (0.62 - 0.23 * Tpr) * Ppr + (0.066 / (Tpr - 0.86) - 0.037) * Ppr * Ppr + 0.32 * Math.pow(Ppr, 6) / Math.pow(10, 9 * (Tpr - 1));
  const C = 0.132 - 0.32 * Math.log10(Tpr);
  const D = Math.pow(10, 0.3106 - 0.49 * Tpr + 0.1824 * Tpr * Tpr);
  const Z = Math.max(0.25, A + (1 - A) * Math.exp(-B) + C * Math.pow(Ppr, D));
  const rhoG = 2.7 * p * f.gg / (Z * TR);                                    // lbm/ft³
  const Bg = 0.0283 * Z * TR / p;                                            // ft³/scf
  const M = 28.97 * f.gg;
  const K = (9.4 + 0.02 * M) * Math.pow(TR, 1.5) / (209 + 19 * M + TR);
  const X = 3.5 + 986 / TR + 0.01 * M, Y = 2.4 - 0.2 * X;
  const muG = 1e-4 * K * Math.exp(X * Math.pow(rhoG / 62.4, Y));            // cP
  const rhoW = 62.4 * f.gw;
  const muW = Math.exp(1.003 - 1.479e-2 * T + 1.982e-5 * T * T);
  // surface tension (dyn/cm): dead oil (Baker–Swerdloff) reduced for dissolved gas, water ≈ 70
  const s68 = 39 - 0.2571 * f.api, s100 = 37.5 - 0.2571 * f.api;
  const sDead = T <= 68 ? s68 : T >= 100 ? s100 : s68 - (T - 68) * (s68 - s100) / 32;
  const sO = Math.max(1, sDead * (1 - 0.024 * Math.pow(p, 0.45)));
  return { Rs, Bo, rhoO, muO, Z, rhoG, Bg, muG, rhoW, muW, sO, sW: 70, go };
}

/** Standing bubble-point pressure (psia) for the producing GOR. */
export function standingPb(f, T) {
  return 18.2 * (Math.pow(f.gor / f.gg, 0.83) * Math.pow(10, 0.00091 * T - 0.0125 * f.api) - 1.4);
}

/** Chen explicit friction factor (Moody). */
function moody(Re, eD) {
  if (Re < 2000) return 64 / Math.max(Re, 1);
  const a = Math.log10(Math.pow(eD, 1.1098) / 2.8257 + Math.pow(7.149 / Re, 0.8981));
  const inv = -2 * Math.log10(eD / 3.7065 - 5.0452 / Re * a);
  return 1 / (inv * inv);
}

/**
 * Pressure gradient (psi/ft, positive downward) at pressure p (psia), temperature T (°F)
 * for liquid rate qL (STB/d). Returns { dpdz, HL, lam, pattern, vsl, vsg, ... }.
 */
export function gradient(f, w, qL, p, T, method = 'bb') {
  const pv = pvt(f, p, T);
  const d = w.id / 12;                       // ft
  const Ap = Math.PI * d * d / 4;
  const qo = qL * (1 - f.wc), qw = qL * f.wc;
  const qOil = qo * pv.Bo * 5.615 / 86400;   // ft³/s in situ
  const qWat = qw * 5.615 / 86400;
  const qGas = Math.max(0, qo * (f.gor - pv.Rs) * pv.Bg / 86400);
  const vsl = (qOil + qWat) / Ap, vsg = qGas / Ap, vm = vsl + vsg;
  const fo = qOil + qWat > 0 ? qOil / (qOil + qWat) : 1 - f.wc;
  const rhoL = pv.rhoO * fo + pv.rhoW * (1 - fo);
  const muL = pv.muO * fo + pv.muW * (1 - fo);
  const sL = pv.sO * fo + pv.sW * (1 - fo);
  const lam = vm > 0 ? vsl / vm : 1;
  const rhoN = rhoL * lam + pv.rhoG * (1 - lam);
  const muN = muL * lam + pv.muG * (1 - lam);
  const Re = 1488 * rhoN * vm * d / muN;
  const fn = moody(Re, w.rough / w.id);

  let HL = lam, pattern = 'single-phase liquid';
  if (method === 'bb' && lam < 0.9999 && vm > 0) {
    const NFr = vm * vm / (G * d);
    const L1 = 316 * Math.pow(lam, 0.302), L2 = 0.0009252 * Math.pow(lam, -2.4684);
    const L3 = 0.1 * Math.pow(lam, -1.4516), L4 = 0.5 * Math.pow(lam, -6.738);
    const NLv = 1.938 * vsl * Math.pow(rhoL / sL, 0.25);
    const hl = (kind) => {
      const k = { seg: [0.98, 0.4846, 0.0868, 0.011, -3.768, 3.539, -1.614], int: [0.845, 0.5351, 0.0173, 2.96, 0.305, -0.4473, 0.0978], dist: [1.065, 0.5824, 0.0609] }[kind];
      const h0 = Math.max(lam, k[0] * Math.pow(lam, k[1]) / Math.pow(NFr, k[2]));
      let Cc = 0;
      if (kind !== 'dist') Cc = Math.max(0, (1 - lam) * Math.log(k[3] * Math.pow(lam, k[4]) * Math.pow(NLv, k[5]) * Math.pow(NFr, k[6])));
      const s18 = Math.sin(1.8 * Math.PI / 2);
      const psi = 1 + Cc * (s18 - 0.333 * s18 * s18 * s18);
      return Math.min(1, Math.max(lam, 0.924 * h0 * psi)); // Payne et al. uphill correction
    };
    if ((lam < 0.01 && NFr < L1) || (lam >= 0.01 && NFr < L2)) { pattern = 'segregated'; HL = hl('seg'); }
    else if (lam >= 0.01 && NFr >= L2 && NFr <= L3) {
      pattern = 'transition';
      const Aw = (L3 - NFr) / (L3 - L2);
      HL = Aw * hl('seg') + (1 - Aw) * hl('int');
    } else if ((lam >= 0.01 && lam < 0.4 && NFr > L3 && NFr <= L1) || (lam >= 0.4 && NFr > L3 && NFr <= L4)) { pattern = 'intermittent'; HL = hl('int'); }
    else { pattern = 'distributed'; HL = hl('dist'); }
  } else if (lam < 0.9999) pattern = 'no-slip mixture';

  const rhoS = rhoL * HL + pv.rhoG * (1 - HL);
  let ftp = fn;
  if (method === 'bb' && lam < 0.9999) {
    const y = lam / (HL * HL);
    let s;
    if (y > 1 && y < 1.2) s = Math.log(2.2 * y - 1.2);
    else { const ly = Math.log(y); s = ly / (-0.0523 + 3.182 * ly - 0.8725 * ly * ly + 0.01853 * Math.pow(ly, 4)); }
    ftp = fn * Math.exp(s);
  }
  const elev = rhoS;                                       // psf/ft (g/gc = 1)
  const fric = ftp * rhoN * vm * vm / (2 * G * d);         // psf/ft
  const Ek = Math.min(0.9, rhoS * vm * vsg / (G * p * 144));
  const dpdz = (elev + fric) / (1 - Ek) / 144;
  return { dpdz, elev: elev / 144, fric: fric / 144, HL, lam, pattern, vsl, vsg, vm, rhoL, rhoN, Re, pvt: pv };
}

/**
 * March a pressure traverse downward from (z0 = 0, p0 psia). The temperature follows
 * the geothermal gradient from the surface temperature, as on a gradient-curve chart.
 * stop(z, p) ends the march. Returns arrays of depth, pressure (psia) and states.
 */
export function traverse(f, w, qL, p0, stop, method = 'bb', dz = 50, maxDepth = 40000) {
  const zs = [0], ps = [p0], st = [];
  let z = 0, p = p0;
  const Tof = (zz) => w.Ts + w.gradT * zz;
  st.push(gradient(f, w, qL, p, Tof(0), method));
  while (!stop(z, p) && z < maxDepth) {
    const g1 = st[st.length - 1].dpdz;
    const pm = p + g1 * dz / 2;
    const g2 = gradient(f, w, qL, pm, Tof(z + dz / 2), method).dpdz;
    p += g2 * dz; z += dz;
    zs.push(z); ps.push(p); st.push(gradient(f, w, qL, p, Tof(z), method));
  }
  return { z: zs, p: ps, st };
}

const interpZ = (tr, pTarget) => {
  for (let i = 1; i < tr.p.length; i++) {
    if (tr.p[i] >= pTarget) {
      const t = (pTarget - tr.p[i - 1]) / (tr.p[i] - tr.p[i - 1]);
      return tr.z[i - 1] + t * (tr.z[i] - tr.z[i - 1]);
    }
  }
  return tr.z[tr.z.length - 1];
};
export const interpP = (tr, zT) => {
  for (let i = 1; i < tr.z.length; i++) {
    if (tr.z[i] >= zT) {
      const t = (zT - tr.z[i - 1]) / (tr.z[i] - tr.z[i - 1]);
      return tr.p[i - 1] + t * (tr.p[i] - tr.p[i - 1]);
    }
  }
  return tr.p[tr.p.length - 1];
};

/**
 * Bottom-hole flowing pressure for one rate.
 * vlpMethod 'chart': gradient-curve (equivalent depth) method, the hand procedure.
 * vlpMethod 'direct': march from the wellhead pressure down to the well depth.
 * Returns { pwf (psig), zeq, ztot, curve } (pressures psig).
 */
export function vlpPoint(f, w, qL, opts = {}) {
  const method = opts.method || 'bb';
  const pwhA = w.pwh + PSC;
  if (opts.vlpMethod === 'direct') {
    const tr = traverse(f, w, qL, pwhA, (z) => z >= w.depth, method);
    return { pwf: interpP(tr, w.depth) - PSC, zeq: 0, ztot: w.depth, curve: tr };
  }
  let zeq = null;
  const tr = traverse(f, w, qL, PSC, (z, p) => {
    if (zeq === null && p >= pwhA) zeq = z;
    return zeq !== null && z >= zeq + w.depth;
  }, method);
  zeq = interpZ(tr, pwhA);
  const ztot = zeq + w.depth;
  return { pwf: interpP(tr, ztot) - PSC, zeq, ztot, curve: tr };
}

/** VLP curve over a set of liquid rates. */
export function vlpCurve(f, w, rates, opts = {}) {
  return rates.map((q) => ({ q, ...vlpPoint(f, w, q, opts) }));
}

/** Gradient (traverse) curves from 0 psig for a family of rates, down to maxDepth. */
export function gradientCurves(f, w, rates, maxDepth, method = 'bb') {
  return rates.map((q) => ({ q, tr: traverse(f, w, q, PSC, (z) => z >= maxDepth, method, 100) }));
}

/** Nearest tabulated gradient-curve sheet (Brown, 1977 style charts). */
export function nearestChart(w, qL) {
  const tubes = [[1.66, 1.38, '1.66-in OD (1.38-in ID)'], [1.9, 1.61, '1.90-in OD (1.61-in ID)'], [2.375, 1.995, '2⅜-in OD (1.995-in ID)'], [2.875, 2.441, '2⅞-in OD (2.441-in ID)'], [3.5, 2.992, '3½-in OD (2.992-in ID)']];
  let tb = tubes[0];
  for (const t of tubes) if (Math.abs(t[1] - w.id) < Math.abs(tb[1] - w.id)) tb = t;
  const rates = [50, 100, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000, 4000, 6000];
  let r = rates[0];
  for (const x of rates) if (Math.abs(x - qL) < Math.abs(r - qL)) r = x;
  return { tubing: tb[2], rate: r };
}
