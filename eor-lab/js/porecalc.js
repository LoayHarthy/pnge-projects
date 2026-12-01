// Chapter 2 (microscopic efficiency) equations, exactly as in the slides.
const G = 980; // cm/s²
const rad = (d) => (d * Math.PI) / 180;

/** Capillary rise (Eq. 6–7). σ dyn/cm, θ deg, r µm, Δρ g/cm³ → h cm, Pc in dyn/cm² and Pa. */
export function capillaryRise(sigma, thetaDeg, rUm, drho) {
  const r = rUm * 1e-4;
  const pc = (2 * sigma * Math.cos(rad(thetaDeg))) / r;           // dyn/cm² (Eq. 12)
  const h = pc / (drho * G);                                     // cm
  return { h, pcDyn: pc, pcPa: pc / 10, cos: Math.cos(rad(thetaDeg)) };
}
/** Surface tension from a measured rise (Eq. 7): σ = r h Δρ g / (2 cos θ). */
export const sigmaFromRise = (rUm, h, drho, thetaDeg) => (rUm * 1e-4 * h * drho * G) / (2 * Math.cos(rad(thetaDeg)));

export function wettability(theta) {
  if (theta < 30) return 'strongly water-wet';
  if (theta < 75) return 'water-wet';
  if (theta <= 105) return 'intermediate';
  if (theta <= 150) return 'oil-wet';
  return 'strongly oil-wet';
}

/** Transition zone from a range of pore radii: Pc = 2σcosθ/r, H = Pc/(Δρ g). */
export function transitionZone(sigma, thetaDeg, rMinUm, rMaxUm, drho) {
  const H = (r) => capillaryRise(sigma, thetaDeg, r, drho).h / 100; // m
  return { Hsmall: H(rMinUm), Hlarge: H(rMaxUm), thickness: H(rMinUm) - H(rMaxUm), H };
}

// ---- two-phase relative permeability (Eq. 19–22) ----
export const snw = (Sw, Siw) => Math.min(1, Math.max(0, (Sw - Siw) / (1 - Siw)));
export const coreyKrw = (Sw, Siw) => Math.pow(snw(Sw, Siw), 4);
export const coreyKrnw = (Sw, Siw) => { const s = snw(Sw, Siw); return (1 - s) ** 2 * (1 - s * s); };
export const naarKrow = (Sw, Siw) => { const s = snw(Sw, Siw); return s >= 0.5 ? 0 : Math.pow(1 - 2 * s, 1.5) * (2 - Math.sqrt(1 - 2 * s)); };

// ---- three-phase kro (Eq. 26–36) ----
// Two-phase sets for Stone's models use Corey's form: oil/water with water wetting,
// gas/liquid with the liquid wetting, both with irreducible water Siw.
function twoPhaseSets(Sw, Sg, Siw) {
  const krw = coreyKrw(Sw, Siw), krow = coreyKrnw(Sw, Siw);
  const SL = 1 - Sg;
  const krog = coreyKrw(SL, Siw), krg = coreyKrnw(SL, Siw);
  return { krw, krow, krog, krg, krocw: 1 };
}
export function stone1(Sw, Sg, Siw, Sor) {
  const So = 1 - Sw - Sg;
  if (So <= Sor) return 0;
  const d = 1 - Siw - Sor;
  const Snw = Math.max(0, (Sw - Siw) / d), Sno = (So - Sor) / d, Sgn = Sg / d;
  const t = twoPhaseSets(Sw, Sg, Siw);
  const bw = (t.krow / t.krocw) / Math.max(1e-9, 1 - Snw);
  const bg = (t.krog / t.krocw) / Math.max(1e-9, 1 - Sgn);
  return Math.max(0, Math.min(1, t.krocw * Sno * bw * bg));
}
export function stone2(Sw, Sg, Siw) {
  const t = twoPhaseSets(Sw, Sg, Siw);
  const v = t.krocw * ((t.krow / t.krocw + t.krw) * (t.krog / t.krocw + t.krg) - (t.krw + t.krg));
  return Math.max(0, Math.min(1, v));
}
export function nhw(Sw, Sg, Siw, Sor) {
  const So = 1 - Sw - Sg;
  if (So <= Sor) return 0;
  return Math.max(0, Math.min(1, (So ** 3 * (1 - Sg + 2 * Sw - 3 * Siw)) / (1 - Siw) ** 4));
}

// ---- trapping ----
/** Jamin threshold (Exercise 1 / Eq. for Figs 2.13–2.14): Δp = 2σ(cosθB/rB − cosθA/rA). SI units. */
export function jamin(sigmaN, rA, rB, thA, thB) {
  const pcA = (2 * sigmaN * Math.cos(rad(thA))) / rA, pcB = (2 * sigmaN * Math.cos(rad(thB))) / rB;
  return { pcA, pcB, dp: pcB - pcA };
}

/**
 * Pore doublet (Exercise 2). SI inputs: r1, r2 (m), L (m), mu (Pa·s), sigma (N/m), theta (deg), dpBA (Pa).
 * Stage 1: fixed pB − pA, both pores contain an oil–water interface.
 * Stage 2: after the first pore breaks through, the total rate is held at its pre-breakthrough value.
 */
export function poreDoublet({ r1, r2, L, mu, sigma, theta, dpBA }) {
  const pc = (r) => (2 * sigma * Math.cos(rad(theta))) / r;
  const v = (r) => (r * r / (8 * mu * L)) * (pc(r) - dpBA);
  const s1 = { pc1: pc(r1), pc2: pc(r2), v1: v(r1), v2: v(r2) };
  const out = { stage1: s1 };
  if (s1.v1 <= 0 && s1.v2 <= 0) { out.outcome = 'none'; return out; }
  const fastIs1 = s1.v1 >= s1.v2;
  const vF = fastIs1 ? s1.v1 : s1.v2, vS = fastIs1 ? s1.v2 : s1.v1;
  const tbt = L / vF;
  const xSlow = Math.max(0, vS) * tbt;
  out.fast = fastIs1 ? 1 : 2;
  out.tbt = tbt; out.xSlow = xSlow; out.oilLeft = L - xSlow;
  const QT = Math.PI * (r1 * r1 * Math.max(0, s1.v1) + r2 * r2 * Math.max(0, s1.v2));
  const dpAB = (8 * mu * L * QT) / (Math.PI * (r1 ** 4 + r2 ** 4));
  const v1b = (r1 * r1 * dpAB) / (8 * mu * L), v2b = (r2 * r2 * dpAB) / (8 * mu * L);
  const vSlowAfter = fastIs1 ? v2b : v1b;
  out.stage2 = { QT, dpAB, v1: v1b, v2: v2b, share1: v1b * r1 * r1 / (v1b * r1 * r1 + v2b * r2 * r2) };
  out.dtClear = out.oilLeft / vSlowAfter;
  out.tEnd = tbt + out.dtClear;
  out.outcome = 'cleared';
  return out;
}

/** Microscopic displacement efficiency E_D = (Soi − Sor)/Soi. */
export const ED = (Soi, Sor) => (Soi - Sor) / Soi;
