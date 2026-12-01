// Run: node tests/ipr-vlp.test.mjs
// IPR checks use the worked examples in Lecture 3; VLP checks use physical limits.
import { buildIPR, pwfAt, vogelD, futureIPR } from '../js/ipr.js';
import { gradient, vlpCurve, pvt } from '../js/vlp.js';

let fails = 0;
function near(name, got, want, tol) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(46)} got ${Number(got).toFixed(4)}  want ${want}`);
}
const base = { J: 1, useTestJ: true, n: 1, skin: 0, re: 1490, rw: 0.328, k: 8, h: 40, muo: 1.2, Bo: 1.2, moRatio: 1 };

// Class work Example 1 (saturated Vogel): pr 2085, q 282 @ 1765 psig
let p = { ...base, pr: 2085, pb: 2085, pwfTest: 1765, qTest: 282 };
let m = buildIPR('vogel', p);
near('Vogel qmax (1097)', m.qmax, 1097, 1.5);
near('Vogel q at 1485 psig (496)', m.q(1485), 496, 1.5);
near('Vogel pwf for 400 STB/d (1618; lecture rounds x)', pwfAt(m, p.pr, 400), 1618, 4);
near('Vogel q at 1000 (790)', m.q(1000), 790, 1.5);
near('Vogel q at 300 (1046)', m.q(300), 1046, 1.5);

// Undersaturated Example 1: pr 4000, pb 2000, test 200 @ 3000
p = { ...base, pr: 4000, pb: 2000, pwfTest: 3000, qTest: 200 };
m = buildIPR('composite', p);
near('Composite J (0.2)', m.J, 0.2, 1e-9);
near('Composite qb (400)', m.qb, 400, 1e-6);
near('Composite q at 1500 (489)', m.q(1500), 489, 0.5);
near('Composite q at 1000 (556)', m.q(1000), 556, 0.5);
near('Composite q at 500 (600)', m.q(500), 600, 0.5);
near('Composite qmax (622)', m.q(0), 622, 0.5);
// retested below pb: 532 @ 1200
m = buildIPR('composite', { ...p, pwfTest: 1200, qTest: 532 });
near('Composite J from test below pb (0.20)', m.J, 0.2, 0.002);

// Standing with S = 0 equals Vogel
p = { ...base, pr: 2085, pb: 2085, pwfTest: 1765, qTest: 282 };
near('Standing FE=1 equals Vogel at 1000', buildIPR('standing', p).q(1000), buildIPR('vogel', p).q(1000), 1e-6);
// Future: 1st approximation and Fetkovich
const f1 = futureIPR('first', p, 1800);
const r = 1800 / 2085;
near('Future 1st approx qmax', f1.qmax, (282 / vogelD(1765 / 2085)) * r * (0.2 + 0.8 * r), 1e-6);
near('Future Fetkovich qmax', futureIPR('fetkovich', p, 1800).qmax, (282 / vogelD(1765 / 2085)) * r ** 3, 1e-6);
// Fetkovich n = 1, saturated
const fk = buildIPR('fetkovich', { ...p, n: 1 });
near('Fetkovich passes test point', fk.q(1765), 282, 1e-9);

// VLP physical checks
const fl = { api: 35, gg: 0.7, gw: 1.0, gor: 0, wc: 1 };
const w = { id: 2.441, rough: 0.0006, depth: 8000, pwh: 100, Ts: 80, gradT: 0, };
const gw = gradient(fl, w, 1, 1000, 80);
near('Water column gradient at ~0 rate (0.433 psi/ft)', gw.dpdz, 0.433, 0.003);
const fo = { api: 35, gg: 0.7, gw: 1.07, gor: 400, wc: 0.3 };
const ww = { id: 2.441, rough: 0.0006, depth: 8000, pwh: 150, Ts: 80, gradT: 100 / 8000 };
const curve = vlpCurve(fo, ww, [50, 200, 400, 800, 1500, 3000], {});
console.log('VLP (q, pwf psig, zeq ft):', curve.map((c) => `${c.q}:${c.pwf.toFixed(0)}/${c.zeq.toFixed(0)}`).join('  '));
const direct = vlpCurve(fo, ww, [400], { vlpMethod: 'direct' })[0].pwf;
near('Chart vs direct march at 400 STB/d (within 5%)', direct / curve[2].pwf, 1, 0.05);
const avgGrad = (curve[2].pwf - ww.pwh) / ww.depth;
near('Average gradient 0.2–0.4 psi/ft', avgGrad > 0.2 && avgGrad < 0.4 ? 1 : 0, 1, 0);
const pv = pvt(fo, 2000, 180);
console.log('PVT @2000 psia 180°F:', Object.fromEntries(Object.entries(pv).map(([k, v]) => [k, +v.toFixed(4)])));

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
