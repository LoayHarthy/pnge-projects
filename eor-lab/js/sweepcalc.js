// Chapter 5 (macroscopic displacement efficiency) equations from the slides.
import { eaFromFw, fiFromEa, gammaFig, eaBT, craigEi, spivakE } from './charts.js?v=2';

/** Case P volume balance (slides 6–16). */
export function volumeBalance({ Vp, Soi, Sor, Ea, Ei, Bo }) {
  const Ev = Ea * Ei;
  const prod = Vp * Ev * (Soi - Sor);
  const inContact = Vp * Ev * Sor;
  const outside = Vp * (1 - Ev) * Soi;
  const initial = Vp * Soi;
  const ED = (Soi - Sor) / Soi;
  return { Ev, prod, inContact, outside, initial, ED, E: Ev * ED, Np: prod / Bo };
}

/** Caudle–Witte five-spot at a producing WOR (Example 1 sequence). Field units. */
export function caudleWitte({ M, WOR, Aacres, h, phi, Soi, Sor, Bo, k, kro, dp, muo, rw }) {
  const fw = WOR / (1 + WOR);
  const Ea = eaFromFw(M, fw);
  const Vp = (Aacres * 43560 * h * phi) / 5.615;
  const Vpd = Vp * (Soi - Sor);
  const Np = (Ea * Vpd) / Bo;
  const Fi = fiFromEa(M, Ea);
  const Vi = Fi === null ? null : Fi * Vpd;
  const gamma = gammaFig(M, Ea);
  const d = Math.sqrt((Aacres * 43560) / 2);
  const i0 = (0.001538 * k * kro * h * dp) / (muo * (Math.log10(d / rw) - 0.2688));
  const q = gamma * i0;
  const qo = q / (1 + WOR), qw = q - qo;
  return { fw, Ea, Vp, Vpd, Np, Fi, Vi, gamma, d, i0, q, qo, qw, RF: Ea * (Soi - Sor) / Soi, EaBT: eaBT(M) };
}

/** Claridge / Koval miscible five-spot (Eqs. 4.21–4.23). */
export function claridge(M, Fi) {
  const Fbt = Math.sqrt(0.9 / (M + 1.1));
  const Fmu = Math.pow(0.78 + 0.22 * Math.pow(M, 0.25), 4);
  if (Fi <= Fbt) return { Fbt, Fmu, C: null, R: Fi, beforeBT: true };
  const C = (1.6 / Math.pow(Fmu, 0.61)) * Math.pow((Fi - Fbt) / (1 - Fbt), 1.28 / Math.pow(Fmu, 0.26));
  return { Fbt, Fmu, C, R: (Fbt + C) / (1 + C), beforeBT: false };
}

/**
 * Layered linear reservoir without crossflow (Case L / Dykstra–Parsons), field units.
 * layers: [{k (mD), h (ft)}]; t in days. Returns per-layer state and totals.
 */
export function layered({ layers, L, W, phi, dP, krw, kro, muInj, muo, dS }, t) {
  const lw = krw / muInj, lo = kro / muo, M = lw / lo;
  const res = layers.map((ly) => {
    const kD = ly.k / 1000, A = W * ly.h;
    const coef = 6.327 * kD * lw * dP / (phi * dS);       // ft²/day units for the front equation
    const tbt = (L * L * (M + 1)) / (2 * coef);
    let x;
    if (t >= tbt) x = L;
    else {
      // (1 − M)/2 x² + M L x − coef t = 0
      const a = (1 - M) / 2, b = M * L, c = -coef * t;
      x = Math.abs(a) < 1e-12 ? -c / b : (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
      x = Math.min(L, Math.max(0, x));
    }
    const q = ((6.327 / 5.615) * kD * A * dP) / (x / lw + (L - x) / lo);   // bbl/d at this front position
    const D = (phi * A * L * dS) / 5.615;                                  // displaceable oil in the layer
    const Np = (phi * A * x * dS) / 5.615;
    const Wi = t >= tbt ? D + q * (t - tbt) : Np;
    return { k: ly.k, h: ly.h, kD, A, tbt, x, y: x / L, q, D, Np, Wi, water: t >= tbt, Vp: phi * A * L / 5.615 };
  });
  const sumVp = res.reduce((s, r) => s + r.Vp, 0);
  const Ev = res.reduce((s, r) => s + r.Vp * r.y, 0) / sumVp;
  const Np = res.reduce((s, r) => s + r.Np, 0), Wi = res.reduce((s, r) => s + r.Wi, 0);
  const qo = res.filter((r) => !r.water).reduce((s, r) => s + r.q, 0);
  const qw = res.filter((r) => r.water).reduce((s, r) => s + r.q, 0);
  return { M, layers: res, Ev, Np, Wi, Wp: Wi - Np, qo, qw, WOR: qo > 0 ? qw / qo : Infinity, firstBT: Math.min(...res.map((r) => r.tbt)) };
}

/** Front fractions at first breakthrough (Dykstra–Parsons, slide 69): M y + (1−M) y²/2 = (ki/kfast)(M+1)/2 */
export function dpAtBreakthrough(ks, M) {
  const kf = Math.max(...ks);
  return ks.map((k) => {
    const r = k / kf;
    if (r >= 1) return 1;
    const a = (1 - M) / 2, b = M, c = -r * (M + 1) / 2;
    if (Math.abs(a) < 1e-12) return -c / b;
    const roots = [(-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a), (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a)];
    return roots.find((y) => y >= -1e-9 && y <= 1 + 1e-9) ?? Math.min(1, Math.max(0, roots[0]));
  });
}

/** Layered five-spot at first breakthrough (Example 7): equal area and φ, M ≈ 1. */
export function layeredFiveSpot(layers, M) {
  const Ea1 = eaBT(M);
  const kf = Math.max(...layers.map((l) => l.k));
  const Ea = layers.map((l) => Math.min(1, (l.k / kf) * Ea1));
  const sh = layers.reduce((s, l) => s + l.h, 0);
  const Ev = layers.reduce((s, l, i) => s + l.h * Ea[i], 0) / sh;
  return { Ea1, Ea, Ev };
}

/** Gravity scales (Case G, SI) and Craig/Spivak correlations (field units). */
export const gravityScales = ({ mu, u, L, k, drho, H }) => {
  const dpv = (mu * u * L) / k, dpg = drho * 9.81 * H;
  return { dpv, dpg, ratio: dpv / dpg };
};
export function craig({ uFtDay, muo, L, k, drho, h, M }) {
  const u = uFtDay / 5.615;
  const Rvg = (2050 * u * muo * L) / (k * drho * h);
  return { u, Rvg, Ei: craigEi(M, Rvg) };
}
export function spivak({ kH, kV, Aflow, qBblDay, muo, drho, M }) {
  const q = qBblDay * 5.615, grad = 0.433 * drho;
  const Fgv = (0.00633 * Math.sqrt(kV * kH) * grad * Aflow) / (q * muo);
  return { q, grad, Fgv, Ep: spivakE(M, Fgv) };
}
