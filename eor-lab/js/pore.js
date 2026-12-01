/* global Plotly */
import { stepM, setupSubpages, renderHeader, loadShared, saveShared, SHARED_DEFAULTS, buildPanel, setupTabs, onThemeChange, bindMinis, theme, playout, PCONFIG, fx, fs, eq, step, table } from '../shared/common.js?v=3';
import * as P from './porecalc.js?v=3';

renderHeader('pore.html');
const LOCAL = {
  capS: 72, capT: 0, capR: 100, capD: 1,
  wetT: 40, wetS: 30,
  tzS: 30, tzT: 0, tzRmin: 1, tzRmax: 100, tzD: 0.25,
  k3Sw: 0.4,
  jrA: 40, jrB: 10, jS: 30, jT: 0, jP: 3,
  pr1: 10, pr2: 20, pdp: 2.8, pS: 30,
};
const state = { ...loadShared(), ...LOCAL };
const groups = [{ id: 'sh', m: 'kr2 kr3', title: 'Rock (shared)', note: 'Used by the relative-permeability charts and E_D.' }];
const defs = [
  { k: 'Siw', g: 'sh', sym: 'Swi', nm: 'Irreducible water saturation', u: 'fraction', r: [0.05, 0.6, 0.01], shared: true },
  { k: 'Sor', g: 'sh', sym: 'Sor', nm: 'Residual oil saturation', u: 'fraction', r: [0, 0.6, 0.01], shared: true },
];
const panel = buildPanel(document.getElementById('panel'), groups, defs, state, render);
const minis = bindMinis(state, render);
const EX = [
  ['Example 1: capillary rise', { capS: 74.6, capT: 38, capR: 100, capD: 1 }, 'cap'],
  ['Exercise 1: Jamin', { jrA: 40, jrB: 10, jS: 30, jT: 0, jP: 3 }, 'jam'],
  ['Exercise 1, step 3: IFT 10 mN/m', { jrA: 40, jrB: 10, jS: 10, jT: 0, jP: 3 }, 'jam'],
  ['Exercise 2: pore doublet', { pr1: 10, pr2: 20, pdp: 2.8, pS: 30 }, 'pd'],
];
document.getElementById('examples').innerHTML = '<span class="lbl" data-m="cap jam pd">Slide examples</span>' + EX.map(([n, , m], i) => `<button type="button" class="ghost small" data-ex="${i}" data-m="${m}">${n}</button>`).join('');
document.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => { Object.assign(state, EX[+b.dataset.ex][1]); minis.sync(); pdT = 0; render(); }));
document.getElementById('reset').addEventListener('click', () => { Object.assign(state, SHARED_DEFAULTS, LOCAL); panel.sync(); minis.sync(); pdT = 0; render(); });
setupTabs();
onThemeChange(render);
setupSubpages([{ id: 'cap', label: 'Capillary rise' }, { id: 'wet', label: 'Wettability' }, { id: 'tz', label: 'Transition zone' }, { id: 'kr2', label: 'Two-phase kr' }, { id: 'kr3', label: 'Three-phase kr' }, { id: 'jam', label: 'Jamin effect' }, { id: 'pd', label: 'Pore doublet' }]);

const $ = (id) => document.getElementById(id);
const ro = (items) => items.map(([k, v, c]) => `<span class="ro ${c || ''}"><i>${k}</i> ${v}</span>`).join('');

// ---------- capillary tube ----------
function drawCap() {
  const r = P.capillaryRise(state.capS, state.capT, state.capR, state.capD);
  const scale = 6; // px per cm
  let hpx = r.h * scale, off = false;
  if (hpx > 150) { hpx = 150; off = true; }
  if (hpx < -45) { hpx = -45; off = true; }
  const surf = 180, top = surf - hpx, cos = r.cos;
  const tubeL = 172, tubeR = 188;
  const men = `M${tubeL} ${top} Q180 ${top + 7 * cos} ${tubeR} ${top}`;
  const svg = `
    <rect x="40" y="${surf}" width="280" height="45" fill="var(--water)" opacity="0.55"/>
    <path d="M40 140 V225 H320 V140" fill="none" stroke="var(--muted)" stroke-width="2"/>
    <rect x="${tubeL}" y="15" width="16" height="200" fill="var(--surface)" stroke="var(--muted)" stroke-width="1.5"/>
    <path d="${men} L${tubeR} 215 L${tubeL} 215 Z" fill="var(--water)" opacity="0.8"/>
    <line x1="200" y1="${surf}" x2="200" y2="${top}" stroke="var(--fg)" stroke-width="1"/>
    <line x1="195" y1="${top}" x2="205" y2="${top}" stroke="var(--fg)"/><line x1="195" y1="${surf}" x2="205" y2="${surf}" stroke="var(--fg)"/>
    <text x="210" y="${(surf + top) / 2 + 4}" font-size="12" fill="var(--fg)">h = ${fx(r.h, 2)} cm${off ? ' (off scale)' : ''}</text>
    <text x="48" y="${surf - 6}" font-size="11" fill="var(--muted)">free surface</text>`;
  $('cap-svg').innerHTML = svg;
  $('cap-ro').innerHTML = ro([['h', `${fx(r.h, 2)} cm`, r.h >= 0 ? 'good' : 'bad'], ['Pc = 2σcosθ/r', `${fs(r.pcPa, 3)} Pa`], ['cos θ', fx(r.cos, 3)], ['Liquid', state.capT < 90 ? 'wets the tube (rises)' : 'does not wet (depressed)']]);
  return r;
}

// ---------- wettability drop ----------
function drawWet() {
  const th = Math.min(177, Math.max(3, state.wetT)) * Math.PI / 180;
  const a = 70, cx = 180, base = 150;
  const R = a / Math.sin(th);
  const large = state.wetT > 90 ? 1 : 0;
  const path = `M${cx - a} ${base} A ${R} ${R} 0 ${large} 1 ${cx + a} ${base} Z`;
  // tangent line at the right contact point, through water
  const tx = cx + a, len = 42;
  const ang = Math.PI - th; // tangent direction measured from +x, going up-left into the drop
  const ex = tx + len * Math.cos(ang), ey = base - len * Math.sin(ang);
  const cls = P.wettability(state.wetT);
  $('wet-svg').innerHTML = `
    <rect x="0" y="0" width="360" height="${base}" fill="var(--oil)" opacity="0.18"/>
    <rect x="0" y="${base}" width="360" height="50" fill="var(--rock)"/>
    <path d="${path}" fill="var(--water)" opacity="0.75" stroke="var(--water)"/>
    <line x1="${tx}" y1="${base}" x2="${ex}" y2="${ey}" stroke="var(--fg)" stroke-width="1.5"/>
    <path d="M${tx - 22} ${base} A 22 22 0 0 1 ${tx + 22 * Math.cos(ang)} ${base - 22 * Math.sin(ang)}" fill="none" stroke="var(--front)" stroke-width="2"/>
    <text x="${tx + 8}" y="${base - 26}" font-size="13" fill="var(--front)">θ = ${state.wetT}°</text>
    <text x="10" y="20" font-size="12" fill="var(--muted)">Oil</text><text x="10" y="${base + 30}" font-size="12" fill="var(--fg)">Rock surface</text>
    <text x="${cx}" y="${base - 8}" text-anchor="middle" font-size="12" fill="var(--fg)">Water</text>`;
  const cos = Math.cos(state.wetT * Math.PI / 180);
  $('wet-ro').innerHTML = ro([['Rock is', cls, state.wetT < 90 ? 'good' : 'bad'], ['σos − σws = σow cosθ', `${fx(state.wetS * cos, 2)} dyn/cm`], ['cos θ', fx(cos, 3)]]);
}

// ---------- transition zone ----------
function drawTZ() {
  const tz = P.transitionZone(state.tzS, state.tzT, state.tzRmin, Math.max(state.tzRmax, state.tzRmin), state.tzD);
  const n = 6, rs = [];
  for (let i = 0; i < n; i++) rs.push(state.tzRmin * Math.pow(Math.max(state.tzRmax, state.tzRmin) / state.tzRmin, i / (n - 1)));
  const Hs = rs.map((r) => tz.H(r));
  const Hmax = Math.max(...Hs, 1e-6);
  const fwl = 235, span = 200, scale = span / Hmax;
  let svg = `<rect x="0" y="${fwl}" width="800" height="25" fill="var(--water)" opacity="0.6"/><text x="10" y="${fwl + 17}" font-size="12" fill="var(--fg)">Free water level (Pc = 0)</text>`;
  svg += `<rect x="0" y="20" width="800" height="${fwl - 20}" fill="var(--oil)" opacity="0.15"/>`;
  rs.forEach((r, i) => {
    const x = 90 + i * 85, w = 8 + i * 5, hpx = Hs[i] * scale;
    svg += `<rect x="${x}" y="20" width="${w}" height="${fwl - 20}" fill="var(--surface)" stroke="var(--muted)"/>`;
    svg += `<rect x="${x}" y="${fwl - hpx}" width="${w}" height="${hpx}" fill="var(--water)"/>`;
    svg += `<text x="${x + w / 2}" y="${fwl - hpx - 6}" text-anchor="middle" font-size="11" fill="var(--fg)">${fs(Hs[i], 2)} m</text>`;
    svg += `<text x="${x + w / 2}" y="14" text-anchor="middle" font-size="10" fill="var(--muted)">${fs(r, 2)} µm</text>`;
  });
  const yTop = fwl - Hs[0] * scale, yBot = fwl - Hs[n - 1] * scale;
  svg += `<line x1="640" y1="${yTop}" x2="640" y2="${yBot}" stroke="var(--front)" stroke-width="2"/><line x1="632" y1="${yTop}" x2="648" y2="${yTop}" stroke="var(--front)" stroke-width="2"/><line x1="632" y1="${yBot}" x2="648" y2="${yBot}" stroke="var(--front)" stroke-width="2"/>`;
  svg += `<text x="656" y="${(yTop + yBot) / 2}" font-size="12" fill="var(--front)">transition zone</text><text x="656" y="${(yTop + yBot) / 2 + 16}" font-size="12" fill="var(--front)">${fs(tz.thickness, 3)} m</text>`;
  svg += `<text x="656" y="40" font-size="11" fill="var(--muted)">100% oil above</text><text x="656" y="${fwl - 6}" font-size="11" fill="var(--muted)">100% water below</text>`;
  $('tz-svg').innerHTML = svg;
  $('tz-ro').innerHTML = ro([['H, smallest pore', `${fs(tz.Hsmall, 3)} m`], ['H, largest pore', `${fs(tz.Hlarge, 3)} m`], ['Zone thickness', `${fs(tz.thickness, 3)} m`, 'good']]);
  return tz;
}

// ---------- relative permeability ----------
function plotKr(T) {
  const Siw = state.Siw, n = 120, Sw = [], krw = [], krnw = [], krow = [];
  for (let i = 0; i <= n; i++) { const s = Siw + (1 - Siw) * i / n; Sw.push(s); krw.push(P.coreyKrw(s, Siw)); krnw.push(P.coreyKrnw(s, Siw)); krow.push(P.naarKrow(s, Siw)); }
  Plotly.react($('kr2-plot'), [
    { x: Sw, y: krw, name: 'krw (Corey and Naar–Henderson)', mode: 'lines', line: { color: T.water, width: 2.5 } },
    { x: Sw, y: krnw, name: 'kro Corey (drainage)', mode: 'lines', line: { color: T.oil, width: 2.5 } },
    { x: Sw, y: krow, name: 'kro Naar–Henderson (imbibition)', mode: 'lines', line: { color: T.c2, width: 2.5, dash: 'dash' } },
  ], playout(T, 'Water saturation Sw', 'Relative permeability', { xaxis: { range: [0, 1] }, yaxis: { range: [0, 1.02] }, hovermode: 'x unified' }), PCONFIG);
  const Sw3 = state.k3Sw, Sg = [], s1 = [], s2 = [], nh = [];
  const SgMax = Math.max(0, 1 - Sw3);
  for (let i = 0; i <= n; i++) { const g = SgMax * i / n; Sg.push(g); s1.push(P.stone1(Sw3, g, Siw, state.Sor)); s2.push(P.stone2(Sw3, g, Siw)); nh.push(P.nhw(Sw3, g, Siw, state.Sor)); }
  Plotly.react($('kr3-plot'), [
    { x: Sg, y: s1, name: 'Stone I', mode: 'lines', line: { color: T.c1, width: 2.5 } },
    { x: Sg, y: s2, name: 'Stone II', mode: 'lines', line: { color: T.c2, width: 2.5 } },
    { x: Sg, y: nh, name: 'Naar–Henderson–Wygal', mode: 'lines', line: { color: T.c3, width: 2.5, dash: 'dash' } },
  ], playout(T, `Gas saturation Sg (Sw = ${fx(Sw3, 2)})`, 'Oil relative permeability kro', { yaxis: { rangemode: 'tozero' }, hovermode: 'x unified' }), PCONFIG);
}

// ---------- Jamin ----------
function drawJamin() {
  const j = P.jamin(state.jS / 1000, state.jrA * 1e-6, state.jrB * 1e-6, state.jT, state.jT);
  const avail = state.jP * 1000;
  const moves = avail > j.dp;
  const hA = Math.min(60, 4 + state.jrA * 0.7), hB = Math.min(60, 3 + state.jrB * 0.7), cy = 85;
  const shift = moves ? 70 : 0;
  const pore = `M10 ${cy - hA} H150 L210 ${cy - hB} H350 V${cy + hB} H210 L150 ${cy + hA} H10 Z`;
  const cos = Math.cos(state.jT * Math.PI / 180);
  const xr = 90 + shift, xf = 190 + shift;
  const hf = moves ? hB : hA - (hA - hB) * (xf - 150) / 60;
  const drop = `M${xr} ${cy - hA} H150 L${Math.min(xf, 210)} ${cy - Math.max(hB, hf)} H${xf} Q${xf + 10 * cos} ${cy} ${xf} ${cy + Math.max(hB, hf)} H${Math.min(xf, 210)} L150 ${cy + hA} H${xr} Q${xr - 10 * cos} ${cy} ${xr} ${cy - hA} Z`;
  $('jam-svg').innerHTML = `
    <path d="${pore}" fill="var(--water)" opacity="0.35" stroke="var(--muted)"/>
    <path d="${drop}" fill="var(--oil)" opacity="0.9" style="transition: d 0.6s"/>
    <text x="14" y="20" font-size="12" fill="var(--fg)">A (rA = ${state.jrA} µm)</text><text x="346" y="20" text-anchor="end" font-size="12" fill="var(--fg)">B (rB = ${state.jrB} µm)</text>
    <text x="180" y="160" text-anchor="middle" font-size="12" fill="${moves ? 'var(--tracer)' : 'var(--front)'}">${moves ? 'The drop passes the throat' : 'Trapped: the barrier is larger than the applied pressure'}</text>`;
  $('jam-ro').innerHTML = ro([['Pc,A = 2σcosθ/rA', `${fs(j.pcA / 1000, 3)} kPa`], ['Pc,B = 2σcosθ/rB', `${fs(j.pcB / 1000, 3)} kPa`], ['Barrier Δp_th', `${fs(j.dp / 1000, 3)} kPa`, 'big'], ['Available', `${fs(state.jP, 3)} kPa`, moves ? 'good' : 'bad']]);
  return { j, moves };
}

// ---------- pore doublet ----------
let pdT = 0, pdPlaying = false, pdLast = 0;
const pdInputs = () => ({ r1: state.pr1 * 1e-6, r2: state.pr2 * 1e-6, L: 0.01, mu: 1e-3, sigma: state.pS / 1000, theta: 0, dpBA: state.pdp * 1000 });
function pdPositions(d, t) {
  const L = 0.01;
  if (d.outcome === 'none') return [0, 0];
  const s1 = d.stage1;
  if (t <= d.tbt) return [Math.min(L, Math.max(0, s1.v1) * t), Math.min(L, Math.max(0, s1.v2) * t)];
  const slowV = d.fast === 1 ? d.stage2.v2 : d.stage2.v1;
  const xs = Math.min(L, d.xSlow + slowV * (t - d.tbt));
  return d.fast === 1 ? [L, xs] : [xs, L];
}
function drawDoublet() {
  const d = P.poreDoublet(pdInputs());
  const tEnd = d.outcome === 'none' ? 1 : d.tEnd * 1.08;
  const t = pdT * tEnd;
  const [x1, x2] = pdPositions(d, t);
  const L = 0.01, X0 = 50, X1 = 310, sc = (X1 - X0) / L;
  const h1 = 4 + state.pr1 * 0.9, h2 = 4 + state.pr2 * 0.9, y1 = 55, y2 = 135;
  const pore = (y, h, x) => `<rect x="${X0}" y="${y - h / 2}" width="${X1 - X0}" height="${h}" fill="var(--oil)" opacity="0.85"/><rect x="${X0}" y="${y - h / 2}" width="${x * sc}" height="${h}" fill="var(--water)"/>`;
  $('pd-svg').innerHTML = `
    <path d="M20 95 H${X0} M${X0} ${y1} V${y2} M${X1} ${y1} V${y2} M${X1} 95 H340" stroke="var(--muted)" stroke-width="2" fill="none"/>
    ${pore(y1, h1, x1)}${pore(y2, h2, x2)}
    <text x="14" y="88" font-size="12" fill="var(--fg)">A</text><text x="344" y="88" font-size="12" fill="var(--fg)">B</text>
    <text x="${X0}" y="${y1 - h1 / 2 - 6}" font-size="11" fill="var(--muted)">Pore 1 · ${state.pr1} µm · water ${fx(x1 * 1000, 2)} mm</text>
    <text x="${X0}" y="${y2 + h2 / 2 + 14}" font-size="11" fill="var(--muted)">Pore 2 · ${state.pr2} µm · water ${fx(x2 * 1000, 2)} mm</text>
    <text x="180" y="185" text-anchor="middle" font-size="12" fill="var(--fg)">t = ${fx(t, 2)} s${d.outcome !== 'none' && t > d.tbt ? ' · after first breakthrough' : ''}</text>`;
  const s = d.stage1;
  const items = [['v1', `${fx(s.v1 * 1000, 3)} mm/s`], ['v2', `${fx(s.v2 * 1000, 3)} mm/s`]];
  if (d.outcome === 'none') items.push(['Result', 'pB − pA exceeds both capillary pressures: water cannot enter', 'bad']);
  else items.push(['First breakthrough', `pore ${d.fast} at ${fx(d.tbt, 2)} s`], ['Oil left in the other pore', `${fx(d.oilLeft * 1000, 2)} mm`], ['pA − pB after', `${fx(d.stage2.dpAB, 1)} Pa`], ['All oil out at', `${fx(d.tEnd, 2)} s`, 'good']);
  $('pd-ro').innerHTML = ro(items);
  $('pd-t').value = Math.round(pdT * 1000);
  return d;
}
$('pd-t').addEventListener('input', () => { pdT = +$('pd-t').value / 1000; pdPlaying = false; $('pd-play').textContent = '▶'; drawDoublet(); });
$('pd-play').addEventListener('click', () => {
  pdPlaying = !pdPlaying; $('pd-play').textContent = pdPlaying ? '❚❚' : '▶';
  if (pdPlaying) { if (pdT >= 1) pdT = 0; pdLast = performance.now(); requestAnimationFrame(pdTick); }
});
function pdTick(now) {
  if (!pdPlaying) return;
  pdT = Math.min(1, pdT + (now - pdLast) / 6000); pdLast = now;
  drawDoublet();
  if (pdT >= 1) { pdPlaying = false; $('pd-play').textContent = '▶'; return; }
  requestAnimationFrame(pdTick);
}

// ---------- calculation sheet ----------
function calc(cap, tz, jm, pd) {
  const Soi = 1 - state.Siw, Sor = state.Sor;
  const s = pd.stage1;
  const sw = 0.5 * (state.Siw + 1);
  return [
    `<p class="intro">Chapter 2 equations with the values currently set in each experiment.</p>`,
    stepM('cap', 1, 'Capillary rise (Eq. 6–7)', [
      eq(`σ cosθ (2πr) = πr² h (ρw − ρa) g   ⇒   h = 2σcosθ / [r (ρw − ρa) g]`),
      eq(`h = 2 × ${state.capS} × cos(${state.capT}°) / [${fs(state.capR * 1e-4, 3)} cm × ${state.capD} × 980] = ${fx(cap.h, 3)} cm`),
      eq(`Inverse (Example 1): σ = r h Δρ g/(2cosθ) = (100×10⁻⁴)(12)(1)(980)/(2 × 0.788) = ${fx(P.sigmaFromRise(100, 12, 1, 38), 1)} dyn/cm`),
    ].join('')),
    stepM('wet', 2, 'Contact angle (Eq. 8)', eq(`σos − σws = σow cosθ = ${state.wetS} × cos(${state.wetT}°) = ${fx(state.wetS * Math.cos(state.wetT * Math.PI / 180), 3)} dyn/cm   → ${P.wettability(state.wetT)}`)),
    stepM('tz', 3, 'Capillary pressure and transition zone (Eq. 11–12, slide 36)', [
      eq(`Pc = 2σow cosθ / r     H = Pc / (Δρ g)`),
      eq(`Smallest pore r = ${state.tzRmin} µm: Pc = ${fs(2 * state.tzS * Math.cos(state.tzT * Math.PI / 180) / (state.tzRmin * 1e-4) / 10, 4)} Pa → H = ${fs(tz.Hsmall, 4)} m`),
      eq(`Largest pore r = ${state.tzRmax} µm: H = ${fs(tz.Hlarge, 4)} m     Transition zone = ${fs(tz.thickness, 4)} m`),
    ].join('')),
    stepM('kr2 kr3', 4, `Relative permeability at Sw = ${fx(sw, 3)} (Eq. 19–22)`, [
      eq(`Snw = (Sw − Siw)/(1 − Siw) = (${fx(sw, 3)} − ${fx(state.Siw, 2)})/${fx(1 - state.Siw, 2)} = ${fx(P.snw(sw, state.Siw), 4)}`),
      eq(`krw = Snw⁴ = ${fx(P.coreyKrw(sw, state.Siw), 4)}   kro,Corey = (1 − Snw)²(1 − Snw²) = ${fx(P.coreyKrnw(sw, state.Siw), 4)}   kro,Naar–Henderson = ${fx(P.naarKrow(sw, state.Siw), 4)}`),
    ].join('')),
    stepM('jam', 5, 'Jamin effect (Exercise 1)', [
      eq(`po − pA = 2σcosθ/rA = ${fs(jm.j.pcA, 4)} Pa     po − pB = 2σcosθ/rB = ${fs(jm.j.pcB, 4)} Pa`),
      eq(`Δp_th = pA − pB = 2σcosθ (1/rB − 1/rA) = ${fs(jm.j.dp, 4)} Pa`),
      eq(`Available ${fs(state.jP * 1000, 4)} Pa ${jm.moves ? '>' : '<'} ${fs(jm.j.dp, 4)} Pa → ${jm.moves ? 'the oil passes' : 'the oil is trapped'}`),
    ].join('')),
    stepM('pd', 6, 'Pore doublet (Exercise 2): L = 10 mm, μ = 1 mPa·s, θ = 0°', [
      eq(`vi = [ri²/(8μL)] (Pc,i − ΔpBA),  Pc,i = 2σ/ri`),
      table(['', 'Pore 1', 'Pore 2'], [
        ['Radius (µm)', state.pr1, state.pr2], ['Pc,i (Pa)', fs(s.pc1, 4), fs(s.pc2, 4)],
        ['Pc,i − ΔpBA (Pa)', fs(s.pc1 - state.pdp * 1000, 4), fs(s.pc2 - state.pdp * 1000, 4)],
        ['Front velocity (mm/s)', fx(s.v1 * 1000, 4), fx(s.v2 * 1000, 4)],
      ]),
      pd.outcome === 'none' ? '<p>Both velocities are negative or zero: water does not enter.</p>' : [
        eq(`First breakthrough: t = L/v_fast = ${fx(pd.tbt, 3)} s in pore ${pd.fast}; oil left in the other pore = ${fx(pd.oilLeft * 1000, 3)} mm`),
        eq(`QT = π(r1²v1 + r2²v2) = ${pd.stage2.QT.toExponential(4)} m³/s, held constant`),
        eq(`pA − pB = 8μL QT/[π(r1⁴ + r2⁴)] = ${fx(pd.stage2.dpAB, 2)} Pa`),
        eq(`After breakthrough: v1 = ${fx(pd.stage2.v1 * 1000, 4)} mm/s, v2 = ${fx(pd.stage2.v2 * 1000, 4)} mm/s → remaining oil leaves in ${fx(pd.dtClear, 3)} s (total ${fx(pd.tEnd, 3)} s)`),
        '<p>The menisci in the slower pore are identical, so there is no net capillary barrier: the ideal model predicts no permanent trapping.</p>',
      ].join(''),
    ].join('')),
    step(7, 'Microscopic displacement efficiency (Eq. 4)', eq(`E_D = (Soi − Sor)/Soi = (${fx(Soi, 2)} − ${fx(Sor, 2)})/${fx(Soi, 2)} = ${fx(P.ED(Soi, Sor), 4)}`)),
  ].join('');
}

function render() {
  state.Sor = Math.min(state.Sor, 1 - state.Siw - 0.01);
  saveShared(state);
  const T = theme();
  const cap = drawCap(); drawWet(); const tz = drawTZ(); plotKr(T); const jm = drawJamin(); const pd = drawDoublet();
  $('calc').innerHTML = calc(cap, tz, jm, pd);
}
render();
