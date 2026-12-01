// Calculation sheet, hand-drawing guide and model notes. All numbers come from the current inputs.
import { vogelD, wigginsD } from './ipr.js?v=4';
import { gradient, nearestChart, vlpPoint } from './vlp.js?v=4';

const f0 = (v) => (v === null || v === undefined || !isFinite(v) ? '—' : Math.round(v).toLocaleString('en-US'));
const fx = (v, d = 3) => (v === null || v === undefined || !isFinite(v) ? '—' : Number(v).toFixed(d));
const eq = (s) => `<div class="eq">${s}</div>`;
const step = (n, title, body) => `<section class="cstep"><div class="n">${n}</div><h3>${title}</h3><div class="body">${body}</div></section>`;
const table = (head, rows) => `<div class="tbl"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const chip = (m, color) => `<span class="legend-chip"><i style="background:var(--${color})"></i>${m.meta.name}</span>`;

function iprSteps(m, P, color) {
  const pr = P.pr, pb = Math.min(P.pb, pr), x = P.pwfTest / pr;
  const L = [];
  switch (m.id) {
    case 'pi':
      L.push(P.useTestJ ? eq(`J = qo/(p̄r − pwf) = ${f0(P.qTest)}/(${f0(pr)} − ${f0(P.pwfTest)}) = ${fx(m.J, 4)} STB/d/psi`) : eq(`J (entered) = ${fx(m.J, 4)} STB/d/psi`));
      L.push(eq(`qo = J (p̄r − pwf)     AOF = J·p̄r = ${f0(m.qmax)} STB/d`));
      break;
    case 'vogel':
      L.push(eq(`pwf/p̄r = ${f0(P.pwfTest)}/${f0(pr)} = ${fx(x, 4)}`));
      L.push(eq(`qo,max = qo / [1 − 0.2(pwf/p̄r) − 0.8(pwf/p̄r)²] = ${f0(P.qTest)}/${fx(vogelD(x), 4)} = ${f0(m.qmax)} STB/d`));
      L.push(eq(`qo = qo,max [1 − 0.2(pwf/p̄r) − 0.8(pwf/p̄r)²]`));
      break;
    case 'wiggins':
      L.push(eq(`qo,max = qo / [1 − 0.52(pwf/p̄r) − 0.48(pwf/p̄r)²] = ${f0(P.qTest)}/${fx(wigginsD(x), 4)} = ${f0(m.qmax)} STB/d`));
      L.push(eq(`qo = qo,max [1 − 0.52(pwf/p̄r) − 0.48(pwf/p̄r)²]`));
      break;
    case 'composite':
    case 'darcy':
      if (m.id === 'darcy') L.push(eq(`J = 0.00708 k h / {μo Bo [ln(re/rw) − 0.75 + S]}\n  = 0.00708 × ${P.k} × ${P.h} / {${P.muo} × ${P.Bo} × [ln(${P.re}/${P.rw}) − 0.75 + ${P.skin}]} = ${fx(m.J, 4)} STB/d/psi`));
      else if (m.info.testCase === 'above') L.push(eq(`Test pwf ≥ pb:  J = qo/(p̄r − pwf) = ${f0(P.qTest)}/(${f0(pr)} − ${f0(P.pwfTest)}) = ${fx(m.J, 4)} STB/d/psi`));
      else L.push(eq(`Test pwf < pb:  J = qo / {(p̄r − pb) + (pb/1.8)[1 − 0.2(pwf/pb) − 0.8(pwf/pb)²]}\n  = ${f0(P.qTest)} / {${f0(pr - pb)} + ${fx(pb / 1.8, 1)} × ${fx(vogelD(P.pwfTest / pb), 4)}} = ${fx(m.J, 4)} STB/d/psi`));
      L.push(eq(`qb = J (p̄r − pb) = ${fx(m.J, 4)} × ${f0(pr - pb)} = ${f0(m.qb)} STB/d`));
      L.push(eq(`pwf ≥ pb:  qo = J (p̄r − pwf)\npwf < pb:  qo = qb + (J pb/1.8)[1 − 0.2(pwf/pb) − 0.8(pwf/pb)²]\nqo,max = qb + J pb/1.8 = ${f0(m.qb)} + ${f0(m.J * pb / 1.8)} = ${f0(m.qmax)} STB/d`));
      break;
    case 'standing':
      L.push(eq(`FE = ln(0.472 re/rw) / [ln(0.472 re/rw) + S] = ${fx(Math.log(0.472 * P.re / P.rw), 3)} / (${fx(Math.log(0.472 * P.re / P.rw), 3)} + ${P.skin}) = ${fx(m.FE, 3)}`));
      L.push(eq(`pwf′ = p̄r − FE (p̄r − pwf)    test: pwf′/p̄r = ${fx(m.info.xTest, 4)}`));
      L.push(eq(`qo,max(FE=1) = qo / Vogel(pwf′/p̄r) = ${f0(P.qTest)}/${fx(vogelD(m.info.xTest), 4)} = ${f0(m.qmax1)} STB/d\nqo = qo,max(FE=1) · [1 − 0.2(pwf′/p̄r) − 0.8(pwf′/p̄r)²]`));
      if (m.FE > 1) L.push(`<p>FE > 1 (stimulated well): the curve is defined only down to pwf′ = 0, which is pwf = ${f0(m.pwfMin)} psig.</p>`);
      break;
    case 'fetkovich':
      if (m.info.case === 3) {
        L.push(`<p>p̄r > pb, so Fetkovich's case 3 applies (linear above pb, n = 1).</p>`);
        L.push(eq(`J = ${fx(m.J, 4)} STB/d/psi (from the test)\npwf < pb:  qo = J [(pb² − pwf²)/(2pb) + (p̄r − pb)]    qo,max = ${f0(m.qmax)} STB/d`));
      } else {
        L.push(eq(`C = qo / (p̄r² − pwf²)ⁿ = ${f0(P.qTest)} / (${f0(pr)}² − ${f0(P.pwfTest)}²)^${P.n} = ${m.C.toExponential(4)} STB/d/psi²ⁿ`));
        L.push(eq(`qo = C (p̄r² − pwf²)ⁿ     qo,max = C p̄r²ⁿ = ${f0(m.qmax)} STB/d`));
      }
      break;
    default:
  }
  const pts = [pr, pr * 0.75, pr * 0.5, pr * 0.25, 0].map((p) => [f0(p), f0(m.q(Math.max(p, m.pwfMin || 0)))]);
  L.push(table(['pwf (psig)', 'qo (STB/d)'], pts));
  if (m.op) L.push(eq(`Operating point with the VLP: q = ${f0(m.op.q)} STB/d at pwf = ${f0(m.op.pwf)} psig`));
  else L.push(`<p>No crossing with the VLP: the well cannot flow naturally at these conditions.</p>`);
  return step('', chip(m, color), L.join(''));
}

export function renderCalc(R, colors) {
  const P = R.P, out = [];
  out.push(`<p class="intro">Every equation below is evaluated with your current inputs. IPR pressures are gauge (psig), as in the lecture.</p>`);
  out.push(`<h3 class="sec-title">Inflow (IPR)</h3>`);
  for (const m of R.models) out.push(iprSteps(m, P, colors[m.id]));
  if (R.future) {
    const i = R.future.info, prf = R.future.prf;
    const method = { first: '1st approximation', fetkovich: 'Fetkovich (qmax ∝ p̄r³)', standing: "Standing's J*", fetkovichC: 'Fetkovich C, n' }[P.futMethod];
    const lines = [];
    if (P.futMethod === 'first') lines.push(eq(`(qo,max)f = (qo,max)p (p̄r,f/p̄r,p)[0.2 + 0.8 (p̄r,f/p̄r,p)] = ${f0(i.qmaxP)} × ${fx(i.r, 4)} × ${fx(0.2 + 0.8 * i.r, 4)} = ${f0(i.qmaxF)} STB/d`));
    if (P.futMethod === 'fetkovich') lines.push(eq(`(qo,max)f = (qo,max)p (p̄r,f/p̄r,p)³ = ${f0(i.qmaxP)} × ${fx(i.r, 4)}³ = ${f0(i.qmaxF)} STB/d`));
    if (P.futMethod === 'standing') lines.push(eq(`J*p = 1.8 qo,max/p̄r = ${fx(i.Jsp, 4)}\nJ*f = J*p (kro/μoBo)f/(kro/μoBo)p = ${fx(i.Jsp, 4)} × ${P.moRatio} = ${fx(i.Jsf, 4)}\nqo = (J*f p̄r,f/1.8)[1 − 0.2(pwf/p̄r,f) − 0.8(pwf/p̄r,f)²],  qo,max = ${f0(i.qmaxF)} STB/d`));
    if (P.futMethod === 'fetkovichC') lines.push(eq(`Cf = Cp (p̄r,f/p̄r,p) = ${i.Cp.toExponential(4)} × ${fx(i.r, 4)} = ${i.Cf.toExponential(4)},  n unchanged`));
    if (R.future.op) lines.push(eq(`Future operating point: ${f0(R.future.op.q)} STB/d at ${f0(R.future.op.pwf)} psig`));
    out.push(step('F', `Future IPR at p̄r,f = ${f0(prf)} psig (${method})`, lines.join('')));
  }

  // VLP steps at the construction rate
  const c = R.cons, w = R.w, f = R.f;
  const g = gradient(f, w, P.qc, c.pwf + 14.7, P.Tb, P.corr);
  const pv = g.pvt;
  out.push(`<h3 class="sec-title">Outflow (VLP) at q = ${f0(P.qc)} STB/d</h3>`);
  out.push(step(1, 'Fluid streams', [
    eq(`qo = q (1 − WC) = ${f0(P.qc * (1 - P.wc))} STB/d   qw = ${f0(P.qc * P.wc)} STB/d   GLR = GOR (1 − WC) = ${f0(R.glr)} scf/STB liquid`),
    eq(`Tubing ID = ${P.tid} in → A = π d²/4 = ${fx(Math.PI * (P.tid / 12) ** 2 / 4, 5)} ft²     ε/d = ${fx(P.rough / P.tid, 6)}`),
  ].join('')));
  out.push(step(2, `Bottom-hole conditions (p ≈ ${f0(c.pwf)} psig, T = ${P.Tb} °F)`, [
    eq(`Rs = ${f0(pv.Rs)} scf/STB   Bo = ${fx(pv.Bo, 3)}   ρo = ${fx(pv.rhoO, 1)} lbm/ft³   μo = ${fx(pv.muO, 2)} cP\nZ = ${fx(pv.Z, 3)}   ρg = ${fx(pv.rhoG, 2)} lbm/ft³   μg = ${fx(pv.muG, 4)} cP   Bg = ${fx(pv.Bg, 5)} ft³/scf`),
    eq(`vsl = ${fx(g.vsl, 3)} ft/s   vsg = ${fx(g.vsg, 3)} ft/s   vm = ${fx(g.vm, 3)} ft/s   λL = vsl/vm = ${fx(g.lam, 3)}`),
    eq(`Beggs & Brill: flow pattern = ${g.pattern},  HL = ${fx(g.HL, 3)}\nρs = ρL HL + ρg (1 − HL) = ${fx(g.rhoL * g.HL + pv.rhoG * (1 - g.HL), 1)} lbm/ft³   NRe = ${f0(g.Re)}`),
    eq(`dp/dz = hydrostatic ${fx(g.elev, 4)} + friction ${fx(g.fric, 4)} = ${fx(g.dpdz, 4)} psi/ft`),
  ].join('')));
  out.push(step(3, P.vlpMethod === 'chart' ? 'Gradient-curve (equivalent depth) construction' : 'Direct march from the wellhead', P.vlpMethod === 'chart' ? [
    eq(`① On the ${f0(P.qc)} STB/d curve, pwh = ${f0(P.pwh)} psig sits at the equivalent depth zeq = ${f0(c.zeq)} ft`),
    eq(`② Add the well depth: zeq + D = ${f0(c.zeq)} + ${f0(P.depth)} = ${f0(c.ztot)} ft`),
    eq(`③ Read the pressure at ${f0(c.ztot)} ft on the same curve: pwf = ${f0(c.pwf)} psig`),
  ].join('') : eq(`Integrate dp/dz from pwh = ${f0(P.pwh)} psig at the surface down to D = ${f0(P.depth)} ft: pwf = ${f0(c.pwf)} psig`)));
  out.push(step(4, 'Repeat for other rates and intersect', `<p>Repeating step 3 for ${R.vlp.length} rates gives the VLP curve. Where it crosses the IPR is the operating point (shown in the nodal plot and in the IPR steps above).</p>`));
  return out.join('');
}

export function renderHand(R) {
  const P = R.P, out = [];
  out.push(`<p class="intro">Use these numbers to reproduce the plots on paper or in Excel.</p>`);
  // IPR table
  const rows = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const p = P.pr * (1 - i / N);
    rows.push([f0(p), ...R.models.map((m) => f0(m.q(Math.max(p, m.pwfMin || 0))))]);
  }
  out.push(step(1, 'IPR: tabulate q for chosen pwf values', [
    `<p>Pick pwf values from p̄r down to 0, calculate q with the model equation, and plot pwf (vertical) against q (horizontal).</p>`,
    table(['pwf (psig)', ...R.models.map((m) => `${m.meta.short} q (STB/d)`)], rows),
  ].join('')));

  // VLP hand method
  // round rates, as tabulated on printed gradient-curve sheets
  const qTop = R.vlp[R.vlp.length - 1].q;
  const nice = [50, 100, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000, 4000, 6000].filter((q) => q <= qTop);
  const pick = (nice.length >= 3 ? nice : [qTop * 0.2, qTop * 0.4, qTop * 0.6, qTop * 0.8, qTop].map(Math.round))
    .map((q) => ({ q, ...vlpPoint(R.f, R.w, q, { method: P.corr, vlpMethod: P.vlpMethod }) }));
  out.push(step(2, 'VLP: read gradient (pressure traverse) curves', [
    `<p><b>Charts to use.</b> Published gradient curves, such as Gilbert (1954) or Brown's <i>The Technology of Artificial Lift Methods</i>, Vol. 1 (1977). Each sheet is for one tubing size and one liquid rate (and water fraction); each line on a sheet is one gas–liquid ratio. The site draws the same kind of curves for your exact inputs (the “Gradient (traverse) curves” plot).</p>`,
    `<ol class="steps-ol">
      <li>Choose the sheet for your tubing size and liquid rate, and the line for your GLR = ${f0(R.glr)} scf/STB.</li>
      <li>Enter the pressure axis (top) at the wellhead pressure pwh = ${f0(P.pwh)} psig, go down to the GLR line and read the equivalent depth zeq.</li>
      <li>Add the true well depth D = ${f0(P.depth)} ft to get zeq + D.</li>
      <li>Go down to zeq + D on the same GLR line and read pwf on the pressure axis.</li>
      <li>Repeat for several rates and plot pwf against q. This is the VLP curve. Its crossing with the IPR is the operating point.</li>
    </ol>`,
    table(['q (STB/d)', 'Nearest chart sheet', 'GLR line (scf/STB)', 'zeq (ft)', 'zeq + D (ft)', 'pwf (psig)'],
      pick.map((v) => { const ch = nearestChart(R.w, v.q); return [f0(v.q), `${ch.tubing}, ${ch.rate} STB/d`, f0(R.glr), P.vlpMethod === 'chart' ? f0(v.zeq) : '—', P.vlpMethod === 'chart' ? f0(v.ztot) : '—', f0(v.pwf)]; })),
    `<p>The site's curves come from the Beggs & Brill correlation. Printed charts were drawn with other correlations and fixed fluid properties, so values read from a chart can differ by tens of psi. The method is the same.</p>`,
  ].join('')));
  out.push(step(3, 'Nodal plot', `<p>Draw both curves on one pwf–q graph. The operating point is where they cross: ${R.models.filter((m) => m.op).map((m) => `${m.meta.short}: ${f0(m.op.q)} STB/d at ${f0(m.op.pwf)} psig`).join('; ') || 'no crossing at these inputs'}.</p>`));
  return out.join('');
}

export function renderNotes() {
  return `
  ${step('A', 'IPR models', table(['Model', 'Equation', 'Use when'], [
    ['Constant PI', 'qo = J (p̄r − pwf)', 'Single-phase oil, pwf above pb'],
    ['Vogel', 'q/qmax = 1 − 0.2(pwf/p̄r) − 0.8(pwf/p̄r)²', 'Saturated reservoir (solution-gas drive), one test'],
    ['Vogel composite', 'linear above pb; qb + (J pb/1.8)·Vogel(pwf/pb) below', 'Undersaturated reservoir, p̄r > pb'],
    ['Wiggins', 'q/qmax = 1 − 0.52(pwf/p̄r) − 0.48(pwf/p̄r)²', 'Three-phase flow, reservoir starting at pb'],
    ['Standing', 'pwf′ = p̄r − FE(p̄r − pwf), Vogel in pwf′', 'Damaged (S > 0) or stimulated (S < 0) wells'],
    ['Fetkovich', 'qo = C (p̄r² − pwf²)ⁿ; case 3 for p̄r > pb', 'Back-pressure (multi-rate) tests, turbulence (n < 1)'],
    ['Darcy + Vogel', 'J = 0.00708kh/[μoBo(ln(re/rw) − 0.75 + S)]', 'Reservoir properties known, no test'],
  ]))}
  ${step('B', 'Future IPR', `<ul>
    <li><b>1st approximation:</b> (qmax)f = (qmax)p (p̄r,f/p̄r,p)[0.2 + 0.8 p̄r,f/p̄r,p]</li>
    <li><b>Fetkovich:</b> (qmax)f = (qmax)p (p̄r,f/p̄r,p)³</li>
    <li><b>Standing:</b> J*f = J*p (kro/μoBo)f/(kro/μoBo)p; without kr data use (p̄r,f/p̄r,p)², which gives the same result as Fetkovich's cube rule</li>
    <li><b>Fetkovich C, n:</b> Cf = Cp (p̄r,f/p̄r,p), n unchanged</li></ul>`)}
  ${step('C', 'VLP', `<ul>
    <li>Pressure gradient: Beggs &amp; Brill (1973) with the Payne et al. holdup correction (×0.924, uphill). The no-slip option sets HL = λL to show how much slip matters.</li>
    <li>PVT: Standing Rs and Bo, Beggs–Robinson oil viscosity, Sutton pseudo-criticals with the Brill–Beggs explicit Z, Lee–Gonzalez–Eakin gas viscosity, Baker–Swerdloff surface tension.</li>
    <li>The gradient-curve method starts each traverse at 0 psig at the surface, exactly as the printed charts do, and uses the equivalent depth of the wellhead pressure. The direct option marches from pwh at the surface instead.</li>
    <li>The temperature on a gradient curve follows the geothermal gradient from the top of the curve. This is the usual chart assumption.</li>
    <li>The VLP is J-shaped: at low rates gas slips past the liquid, the holdup is high and the hydrostatic loss dominates. At high rates friction takes over.</li></ul>`)}
  ${step('D', 'Units', `<p>Pressures psig (psia inside the VLP), rates STB/d, depth ft, tubing ID and roughness in inches, temperature °F, viscosity cP.</p>`)}`;
}
