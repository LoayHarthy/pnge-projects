// Run: node eor-lab/tests/lab.test.mjs  — checks against the worked numbers in the slides.
import * as P from '../js/porecalc.js';
import * as S from '../js/sweepcalc.js';
import * as C from '../js/charts.js';
import { lambda, resistance } from '../js/mobcalc.js';

let fails = 0;
const near = (name, got, want, tol) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(50)} got ${Number(got).toFixed(4)}  want ${want}`);
};

// Chapter 2
near('Ex 1 surface tension (74.6 dyn/cm)', P.sigmaFromRise(100, 12, 1, 38), 74.6, 0.1);
const j = P.jamin(0.030, 40e-6, 10e-6, 0, 0);
near('Jamin threshold (4500 Pa)', j.dp, 4500, 1e-6);
near('Jamin, IFT 10 mN/m (1500 Pa)', P.jamin(0.010, 40e-6, 10e-6, 0, 0).dp, 1500, 1e-6);
const d = P.poreDoublet({ r1: 10e-6, r2: 20e-6, L: 0.01, mu: 1e-3, sigma: 0.03, theta: 0, dpBA: 2800 });
near('Doublet v1 (4.00 mm/s)', d.stage1.v1 * 1000, 4, 1e-9);
near('Doublet v2 (1.00 mm/s)', d.stage1.v2 * 1000, 1, 1e-9);
near('Doublet breakthrough (2.50 s)', d.tbt, 2.5, 1e-9);
near('Doublet oil left (7.50 mm)', d.oilLeft * 1000, 7.5, 1e-9);
near('Doublet QT (2.513e-12 m3/s)', d.stage2.QT * 1e12, 2.513, 1e-3);
near('Doublet pA − pB after BT (376.5 Pa)', d.stage2.dpAB, 376.5, 0.1);
near('Doublet v2 after BT (1.8824 mm/s)', d.stage2.v2 * 1000, 1.8824, 1e-4);
near('Doublet clear time (3.98 s)', d.dtClear, 3.98, 0.005);
near('Background E = 0.5 × 0.7 (0.35)', P.ED(0.6, 0.3) * 0.7, 0.35, 1e-12);
near('Naar–Henderson kro = 0 at Snw ≥ 0.5', P.naarKrow(0.65, 0.3), 0, 1e-12);

// Chapter 4
const lw = lambda(100, 0.3, 1), lo = lambda(100, 0.6, 10);
near('Case M λw (30)', lw, 30, 1e-12);
near('Case M M (5)', lw / lo, 5, 1e-12);
near('Protrusion speed ratio (1.0625)', resistance(0.4, 1, lw, lo) / resistance(0.45, 1, lw, lo), 1.0625, 1e-4);
near('Target viscosity for M = 0.8 (6.25 cP)', (0.3 * 10) / (0.6 * 0.8), 6.25, 1e-12);
near('Polymer pressure cost (1.67)', resistance(0.5, 1, 6, 6) / resistance(0.5, 1, 30, 6), 1.667, 1e-3);

// Chapter 5
const vb = S.volumeBalance({ Vp: 1000, Soi: 0.6, Sor: 0.25, Ea: 0.7, Ei: 1, Bo: 1.25 });
near('Case P produced (245 m3)', vb.prod, 245, 1e-9);
near('Case P E (0.408)', vb.E, 0.4083, 1e-4);
near('Case P Np (196 ST m3)', vb.Np, 196, 1e-9);
near('Case P with Ei = 0.8 (196 m3)', S.volumeBalance({ Vp: 1000, Soi: 0.6, Sor: 0.25, Ea: 0.7, Ei: 0.8, Bo: 1 }).prod, 196, 1e-9);
const cw = S.caudleWitte({ M: 2.87, WOR: 20, Aacres: 20, h: 20, phi: 0.2, Soi: 0.8, Sor: 0.25, Bo: 1, k: 50, kro: 0.94, dp: 1250, muo: 10, rw: 0.5 });
near('Caudle–Witte Ea at WOR 20 (≈0.94, chart)', cw.Ea, 0.94, 0.015);
near('Caudle–Witte Vpd (341,343 bbl)', cw.Vpd, 341343, 5);
near('Caudle–Witte initial rate (63.4 B/D)', cw.i0, 63.4, 0.2);
near('Caudle–Witte γ (≈2.7, chart)', cw.gamma, 2.7, 0.15);
near('Caudle–Witte Fi (2.5 on slide; chart read)', cw.Fi, 2.5, 0.5);
const cl = S.claridge(50, 1);
near('Claridge Fbt (0.133)', cl.Fbt, 0.133, 5e-4);
near('Claridge Fmu (3.472)', cl.Fmu, 3.472, 5e-3);
near('Claridge R at Fi = 1 (0.504)', cl.R, 0.504, 2e-3);
near('Claridge M = 1, R (0.867)', S.claridge(1, 1).R, 0.867, 2e-3);
const caseL = { layers: [{ k: 100, h: 5 }, { k: 20, h: 5 }], L: 350, W: 100, phi: 0.18, dP: 500, krw: 0.27, kro: 0.94, muInj: 1, muo: 20, dS: 0.55 };
let r = S.layered(caseL, 1000);
near('Case L tBT fast (478.82 d)', r.layers[0].tbt, 478.82, 0.05);
near('Case L tBT slow (2,394.09 d)', r.layers[1].tbt, 2394.09, 0.1);
near('Case L xslow at 1,000 d (96.90 ft)', r.layers[1].x, 96.90, 0.01);
near('Case L Np at 1,000 d (3,939.72 STB)', r.Np, 3939.72, 0.5);
near('Case L Wi at 1,000 d (15,265.62 bbl)', r.Wi, 15265.62, 1);
r = S.layered({ ...caseL, muInj: 5.745 }, 815.65);
near('Case L M = 1: first BT xslow (70 ft)', r.layers[1].x, 70, 0.1);
near('Case L M = 1: Ev at first BT (0.60)', r.Ev, 0.6, 1e-3);
const y = S.dpAtBreakthrough([300, 100, 30], 3);
near('Dykstra–Parsons M = 3, 100 mD (0.242)', y[1], 0.242, 1e-3);
near('Dykstra–Parsons M = 3, 30 mD (0.068)', y[2], 0.068, 1e-3);
const lf = S.layeredFiveSpot([{ k: 150, h: 8 }, { k: 60, h: 12 }], 1.02);
near('Layered five-spot Ea2 (0.272 with Ea1 = 0.68)', lf.Ea[1] / lf.Ea1 * 0.68, 0.272, 1e-3);
near('Layered five-spot Ea1 (≈0.68, chart)', lf.Ea1, 0.68, 0.02);
const g = S.gravityScales({ mu: 0.002, u: 1e-6, L: 100, k: 1e-12, drho: 150, H: 10 });
near('Case G ratio (13.6)', g.ratio, 13.6, 0.01);
const cr = S.craig({ uFtDay: 0.075, muo: 2.3, L: 300, k: 200, drho: 0.15, h: 10, M: 1 });
near('Craig Rv/g (≈63)', cr.Rvg, 63, 0.5);
near('Craig Ei,bt at Rv/g = 6.3 (≈0.70, chart)', C.craigEi(1, 6.3), 0.70, 0.02);
const sp = S.spivak({ kH: 200, kV: 50, Aflow: 1000, qBblDay: 8.22 / 5.615, muo: 5, drho: 0.15, M: 5 });
near('Spivak Fg/v (≈1.00)', sp.Fgv, 1.0, 0.01);
near("Spivak E' (≈0.40, chart)", sp.Ep, 0.40, 0.02);

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
