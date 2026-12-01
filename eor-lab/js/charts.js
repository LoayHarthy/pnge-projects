// Curves digitized from the Chapter 5 slides (Green & Willhite 2018, Ch. 4 figures).
// Reading accuracy is about two significant figures, the same as reading the printed chart.
// Each curve: array of [x, y]; x is plotted on a log axis, so interpolation is linear in log10(x).

const L = Math.log10;
function interpCurve(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const t = (L(x) - L(pts[i - 1][0])) / (L(pts[i][0]) - L(pts[i - 1][0]));
      return pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1]);
    }
  }
  return pts[pts.length - 1][1];
}
/** Interpolate between labelled curves. curves: [{v, pts}] sorted by v; lin: interpolate labels linearly (else log). */
function family(curves, x, v, lin = true) {
  const f = (a) => (lin ? a : L(a));
  if (v <= curves[0].v) return interpCurve(curves[0].pts, x);
  if (v >= curves[curves.length - 1].v) return interpCurve(curves[curves.length - 1].pts, x);
  for (let i = 1; i < curves.length; i++) {
    if (v <= curves[i].v) {
      const t = (f(v) - f(curves[i - 1].v)) / (f(curves[i].v) - f(curves[i - 1].v));
      const a = interpCurve(curves[i - 1].pts, x), b = interpCurve(curves[i].pts, x);
      return a + t * (b - a);
    }
  }
  return null;
}

// ---- Fig. 4.9: five-spot areal sweep E_A vs M, curves of Vi/Vpd, plus the breakthrough curve ----
export const FIG49_BT = [[0.1, 1], [0.135, 1], [0.2, 0.94], [0.3, 0.884], [0.5, 0.80], [1, 0.694], [2, 0.597], [3, 0.53], [4, 0.497], [6, 0.455], [10, 0.428], [30, 0.41], [100, 0.403], [1000, 0.40]];
export const FIG49 = [
  { v: 0.5, pts: [[3.9, 0.497], [10, 0.48], [100, 0.435], [1000, 0.405]] },
  { v: 0.6, pts: [[2, 0.597], [10, 0.56], [100, 0.47], [1000, 0.41]] },
  { v: 0.7, pts: [[1, 0.694], [3, 0.635], [10, 0.594], [30, 0.53], [100, 0.483], [1000, 0.41]] },
  { v: 0.8, pts: [[0.5, 0.80], [1, 0.746], [3, 0.67], [10, 0.61], [30, 0.55], [100, 0.497], [1000, 0.415]] },
  { v: 0.9, pts: [[0.27, 0.90], [1, 0.794], [3, 0.70], [10, 0.63], [30, 0.566], [100, 0.51], [1000, 0.415]] },
  { v: 1.0, pts: [[0.135, 1], [0.2, 0.96], [1, 0.842], [3, 0.746], [10, 0.656], [30, 0.587], [100, 0.52], [1000, 0.42]] },
  { v: 1.5, pts: [[0.135, 1], [1, 0.932], [3, 0.87], [10, 0.753], [30, 0.63], [100, 0.54], [1000, 0.425]] },
  { v: 2.0, pts: [[0.135, 1], [1, 0.955], [2.9, 0.94], [10, 0.80], [30, 0.663], [100, 0.56], [1000, 0.43]] },
  { v: 3.0, pts: [[0.135, 1], [1, 0.985], [3, 0.967], [10, 0.867], [30, 0.718], [100, 0.58], [1000, 0.44]] },
];
export const eaBT = (M) => interpCurve(FIG49_BT, M);
/** E_A after injecting Fi = Vi/Vpd (before breakthrough E_A = Fi). */
export function eaFromFi(M, Fi) {
  const bt = eaBT(M);
  if (Fi <= bt) return { Ea: Fi, beforeBT: true };
  const curves = [{ v: bt, pts: [[M, bt]] }, ...FIG49.filter((c) => c.v > bt)];
  // value at M for each curve, then interpolate in Fi
  const vals = curves.map((c) => ({ v: c.v, ea: c.pts.length === 1 ? bt : Math.max(bt, interpCurve(c.pts, M)) }));
  if (Fi >= vals[vals.length - 1].v) return { Ea: vals[vals.length - 1].ea, beforeBT: false, capped: true };
  for (let i = 1; i < vals.length; i++) if (Fi <= vals[i].v) {
    const t = (Fi - vals[i - 1].v) / (vals[i].v - vals[i - 1].v);
    return { Ea: vals[i - 1].ea + t * (vals[i].ea - vals[i - 1].ea), beforeBT: false };
  }
  return { Ea: bt, beforeBT: false };
}
/** Inverse: injected displaceable PV needed to reach E_A at M. */
export function fiFromEa(M, Ea) {
  const bt = eaBT(M);
  if (Ea <= bt) return Ea;
  let lo = bt, hi = 3;
  if (eaFromFi(M, hi).Ea < Ea) return null;
  for (let i = 0; i < 50; i++) { const m = 0.5 * (lo + hi); if (eaFromFi(M, m).Ea < Ea) lo = m; else hi = m; }
  return 0.5 * (lo + hi);
}

// ---- Fig. 4.10: E_A vs M at producing water fractional flow f_D (0 = breakthrough) ----
const ylog = (pairs) => pairs; // documentation helper
export const FIG410 = [
  { v: 0, pts: FIG49_BT },
  { v: 0.4, pts: ylog([[0.13, 1], [0.58, 0.80], [1.77, 0.70], [5.1, 0.60], [12.8, 0.50], [100, 0.41], [1000, 0.40]]) },
  { v: 0.6, pts: [[0.13, 1], [0.9, 0.80], [2.7, 0.70], [8.6, 0.60], [22, 0.50], [200, 0.41], [1000, 0.405]] },
  { v: 0.7, pts: [[0.13, 1], [1.22, 0.80], [3.7, 0.70], [12, 0.60], [30, 0.50], [200, 0.415], [1000, 0.405]] },
  { v: 0.8, pts: [[0.13, 1], [1, 0.92], [2.7, 0.80], [9.4, 0.70], [22, 0.60], [47, 0.50], [300, 0.42], [1000, 0.41]] },
  { v: 0.9, pts: [[0.13, 1], [1, 0.96], [2.8, 0.91], [6.9, 0.80], [16.5, 0.70], [30.5, 0.60], [77, 0.50], [1000, 0.41]] },
  { v: 0.95, pts: [[0.13, 1], [1, 0.975], [2.87, 0.94], [10, 0.80], [22, 0.70], [38, 0.60], [118, 0.50], [1000, 0.415]] },
  { v: 0.98, pts: [[0.13, 1], [1, 0.99], [3, 0.97], [10, 0.93], [18.5, 0.80], [40, 0.70], [79, 0.60], [195, 0.50], [1000, 0.42]] },
];
export const eaFromFw = (M, fw) => family(FIG410, M, Math.min(0.98, Math.max(0, fw)));
/** Inverse of Fig. 4.10: producing fw for a given E_A at M (bisection on fw). */
export function fwFromEa(M, Ea) {
  if (Ea <= eaFromFw(M, 0)) return 0;
  if (Ea >= eaFromFw(M, 0.98)) return 0.98;
  let lo = 0, hi = 0.98;
  for (let i = 0; i < 50; i++) { const m = 0.5 * (lo + hi); if (eaFromFw(M, m) < Ea) lo = m; else hi = m; }
  return 0.5 * (lo + hi);
}

// ---- Fig. 4.11: conductance ratio γ vs M, curves of E_A (log–log, almost straight lines through (1,1)) ----
const GAMMA_HI = [[0, 0.12], [0.3, 0.252], [0.5, 0.452], [0.7, 0.713], [0.9, 0.954], [1.0, 1.0]];   // exponent for M ≥ 1
const GAMMA_LO = [[0, 0], [0.1, 0.526], [0.3, 0.56], [0.5, 0.59], [0.7, 0.62], [0.9, 0.668], [1.0, 1.0]]; // exponent for M < 1
function expo(tab, Ea) {
  if (Ea <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (Ea <= tab[i][0]) {
    const t = (Ea - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0]);
    return tab[i - 1][1] + t * (tab[i][1] - tab[i - 1][1]);
  }
  return 1;
}
export function gammaFig(M, Ea) {
  const m = Math.min(10, Math.max(0.1, M));
  return Math.pow(m, expo(m >= 1 ? GAMMA_HI : GAMMA_LO, Ea));
}

// ---- Fig. 4.17 (Craig): vertical sweep at breakthrough E_i,bt (%) vs R_v/g, curves of M ----
export const FIG417 = [
  { v: 0.057, pts: [[0.14, 52], [0.3, 69], [0.43, 77], [0.65, 86], [0.9, 94]] },
  { v: 0.087, pts: [[0.16, 47.5], [0.33, 64], [0.45, 75], [0.65, 79], [1.3, 89], [2.6, 95]] },
  { v: 0.174, pts: [[0.21, 45], [0.43, 60], [0.87, 75], [1.7, 84], [4.8, 95]] },
  { v: 0.475, pts: [[0.43, 41], [0.85, 50], [1.0, 60], [3.4, 77], [6.7, 88], [14, 95]] },
  { v: 0.745, pts: [[0.27, 26], [0.41, 33], [0.95, 46], [1.2, 54], [2, 61], [4.9, 74.5], [10, 82], [28, 90], [55, 93]] },
  { v: 1.0, pts: [[0.63, 36], [1.3, 48], [2.4, 58], [4.8, 67], [10, 76], [20, 81.5], [40, 87], [55, 88]] },
  { v: 1.345, pts: [[0.35, 23], [1.4, 41], [3.2, 52.5], [13, 66], [24, 72], [55, 77]] },
  { v: 2.1, pts: [[0.47, 21], [0.95, 26], [3.6, 36], [7.6, 43], [15, 46.5], [25, 49], [55, 51]] },
  { v: 5.76, pts: [[0.5, 16], [0.95, 17], [2.3, 20.5], [4.8, 22.5], [20, 24.5], [55, 25.5]] },
  { v: 50, pts: [[6, 11], [60, 11]] },
  { v: 200, pts: [[10, 5], [60, 5]] },
];
export const craigEi = (M, Rvg) => family(FIG417, Rvg, M, false) / 100;

// ---- Fig. 4.18 (Spivak): fractional recovery loss E′ vs F_g/v, curves of M ----
export const FIG418 = [
  { v: 0.2, pts: [[5.5, 0.025], [10, 0.065], [50, 0.28]] },
  { v: 1, pts: [[0.75, 0.025], [1, 0.05], [10, 0.23], [40, 0.485]] },
  { v: 2, pts: [[0.1, 0.035], [1, 0.185], [10, 0.40], [22, 0.61]] },
  { v: 5, pts: [[0.005, 0.03], [0.01, 0.08], [0.1, 0.242], [1, 0.40], [16, 0.71]] },
  { v: 10, pts: [[0.0023, 0.065], [0.01, 0.185], [0.1, 0.335], [1, 0.516], [10, 0.775]] },
  { v: 20, pts: [[0.0016, 0.11], [0.01, 0.23], [0.1, 0.40], [1, 0.60], [7.5, 0.835]] },
];
/** Below a curve's first plotted point E′ is taken as 0 (no measurable loss). */
export function spivakE(M, Fgv) {
  const val = (c) => (Fgv < c.pts[0][0] ? 0 : interpCurve(c.pts, Fgv));
  const cs = FIG418;
  if (M <= cs[0].v) return val(cs[0]);
  if (M >= cs[cs.length - 1].v) return val(cs[cs.length - 1]);
  for (let i = 1; i < cs.length; i++) if (M <= cs[i].v) {
    const t = (L(M) - L(cs[i - 1].v)) / (L(cs[i].v) - L(cs[i - 1].v));
    return val(cs[i - 1]) + t * (val(cs[i]) - val(cs[i - 1]));
  }
  return 0;
}
