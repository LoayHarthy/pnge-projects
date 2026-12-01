/* global Plotly */
import { stepM, setupSubpages, renderHeader, loadShared, saveShared, SHARED_DEFAULTS, buildPanel, setupTabs, onThemeChange, bindMinis, theme, playout, PCONFIG, fx, fs, eq, step, table } from '../shared/common.js?v=3';
import { lambda, resistance, frontAt, timeTo, MD } from './mobcalc.js?v=3';

renderHeader('mobility.html');
const LOCAL = { muInj: 1, k: 100, L: 1, phi: 0.2, dPk: 100, Mtarget: 0.8, xfCost: 0.5, contact: 80 };
const shared = loadShared();
const state = { ...shared, ...LOCAL, muInj: shared.muW };
const groups = [
  { id: 'sh', title: 'Rock and fluids (shared)', note: 'k_rw is taken behind the front (at Sor); k_ro ahead of it (at Swi).' },
  { id: 'inj', title: 'Injected fluid' },
  { id: 'core', m: 'mob race', title: 'Flow path' },
];
const defs = [
  { k: 'krwMax', g: 'sh', sym: 'krw', nm: 'Water rel. perm. behind the front', u: '–', r: [0.02, 1, 0.01], shared: true },
  { k: 'kroMax', g: 'sh', sym: 'kro', nm: 'Oil rel. perm. ahead of the front', u: '–', r: [0.05, 1, 0.01], shared: true },
  { k: 'muO', g: 'sh', sym: 'μo', nm: 'Oil viscosity', u: 'cP', r: [0.5, 100, 0.5], shared: true },
  { k: 'muW', g: 'sh', sym: 'μw', nm: 'Water viscosity', u: 'cP', r: [0.3, 5, 0.05], shared: true },
  { k: 'Siw', g: 'sh', sym: 'Swi', nm: 'Water saturation ahead', u: 'fraction', r: [0.05, 0.6, 0.01], shared: true },
  { k: 'Sor', g: 'sh', sym: 'Sor', nm: 'Residual oil behind', u: 'fraction', r: [0, 0.6, 0.01], shared: true },
  { k: 'muInj', g: 'inj', sym: 'μinj', nm: 'Injected fluid viscosity', u: 'cP', r: [0.3, 40, 0.1], help: 'Equal to μw for plain water; higher for a polymer solution.' },
  { k: 'k', g: 'core', sym: 'k', nm: 'Permeability', u: 'mD', r: [10, 1000, 5] },
  { k: 'L', g: 'core', sym: 'L', nm: 'Path length', u: 'm', r: [0.1, 10, 0.1] },
  { k: 'phi', g: 'core', sym: 'φ', nm: 'Porosity', u: 'fraction', r: [0.05, 0.4, 0.01] },
  { k: 'dPk', g: 'core', sym: 'ΔP', nm: 'Pressure drop (held constant)', u: 'kPa', r: [10, 1000, 10] },
];
const panel = buildPanel(document.getElementById('panel'), groups, defs, state, render);
const minis = bindMinis(state, render);
const caseM = { krwMax: 0.3, kroMax: 0.6, muO: 10, muW: 1, muInj: 1, Siw: 0.3, Sor: 0.3, k: 100, L: 1, phi: 0.2, dPk: 100 };
document.getElementById('examples').innerHTML = '<span class="lbl">Slide examples (Case M)</span>' +
  [['Water, μinj = 1 cP', 1], ['μinj = 5 cP (M = 1)', 5], ['μinj = 10 cP', 10]].map(([n, v]) => `<button type="button" class="ghost small" data-mu="${v}">${n}</button>`).join('');
document.querySelectorAll('[data-mu]').forEach((b) => b.addEventListener('click', () => { Object.assign(state, caseM, { muInj: +b.dataset.mu }); panel.sync(); minis.sync(); raceT = 0; render(); }));
document.getElementById('reset').addEventListener('click', () => { Object.assign(state, SHARED_DEFAULTS, LOCAL, { muInj: SHARED_DEFAULTS.muW }); panel.sync(); minis.sync(); raceT = 0; render(); });
setupTabs();
onThemeChange(render);
setupSubpages([{ id: 'mob', label: 'Mobility ratio M' }, { id: 'race', label: 'Finger growth' }, { id: 'poly', label: 'Water or polymer' }, { id: 'cost', label: 'Pressure cost' }, { id: 'contact', label: 'Contact and recovery' }]);
const $ = (id) => document.getElementById(id);
const ro = (items) => items.map(([k, v, c]) => `<span class="ro ${c || ''}"><i>${k}</i> ${v}</span>`).join('');

// ---------- finger race ----------
let raceT = 0, playing = false, last = 0;
function raceSetup() {
  const li = (state.k * MD * state.krwMax) / (state.muInj * 1e-3), lo = (state.k * MD * state.kroMax) / (state.muO * 1e-3);
  const P = { L: state.L, li, lo, phi: state.phi, dS: Math.max(0.01, 1 - state.Siw - state.Sor), dP: state.dPk * 1000 };
  const x0r = 0.40 * state.L, x0a = 0.45 * state.L;
  const tEnd = timeTo(state.L, x0a, P);
  return { P, x0r, x0a, tEnd };
}
function drawRace(T) {
  const R = raceSetup();
  const t = raceT * R.tEnd;
  const xr = frontAt(t, R.x0r, R.P), xa = frontAt(t, R.x0a, R.P);
  const X0 = 30, X1 = 770, sc = (X1 - X0) / state.L;
  const lane = (y, x, lab) => `<rect x="${X0}" y="${y}" width="${X1 - X0}" height="34" fill="var(--oil)" opacity="0.8" rx="4"/><rect x="${X0}" y="${y}" width="${x * sc}" height="34" fill="${state.muInj > state.muW * 1.05 ? 'var(--polymer)' : 'var(--water)'}" rx="4"/><text x="${X0}" y="${y - 6}" font-size="12" fill="var(--muted)">${lab}: front at ${fx(x, 3)} m</text>`;
  $('race-svg').innerHTML = lane(30, xr, 'Reference path') + lane(105, xa, 'Path with a small lead') +
    `<line x1="${X0 + xr * sc}" y1="64" x2="${X0 + xr * sc}" y2="105" stroke="var(--front)" stroke-dasharray="3 3"/><line x1="${X0 + xa * sc}" y1="64" x2="${X0 + xa * sc}" y2="105" stroke="var(--front)" stroke-dasharray="3 3"/>
     <text x="${X0 + (xr + xa) / 2 * sc}" y="88" text-anchor="middle" font-size="12" fill="var(--front)">lead ${fx((xa - xr) * 1000, 0)} mm</text>`;
  const ratio = resistance(xr, state.L, R.P.li, R.P.lo) / resistance(xa, state.L, R.P.li, R.P.lo);
  const M = R.P.li / R.P.lo;
  $('race-ro').innerHTML = ro([['Elapsed', `${fs(t / 3600, 3)} h`], ['Lead now', `${fx((xa - xr) * 1000, 1)} mm (started at ${fx(0.05 * state.L * 1000, 0)} mm)`, xa - xr > 0.05 * state.L + 1e-9 ? 'bad' : 'good'], ['Speed ratio u_lead/u_ref', fx(ratio, 4)], ['M', fx(M, 3)]]);
  $('race-t').value = Math.round(raceT * 1000);
  // lead history
  const n = 120, ts = [], gap = [];
  for (let i = 0; i <= n; i++) { const tt = R.tEnd * i / n; ts.push(tt / 3600); gap.push((frontAt(tt, R.x0a, R.P) - frontAt(tt, R.x0r, R.P)) * 1000); }
  Plotly.react($('race-plot'), [
    { x: ts, y: gap, mode: 'lines', name: 'Lead', line: { color: T.front, width: 2.5 }, hovertemplate: '%{y:.1f} mm at %{x:.2f} h<extra></extra>' },
    { x: [t / 3600], y: [(xa - xr) * 1000], mode: 'markers', marker: { size: 10, color: T.fg }, hoverinfo: 'skip' },
  ], playout(T, 'Time (h)', 'Lead of the advanced front (mm)', { showlegend: false, yaxis: { rangemode: 'tozero' } }), PCONFIG);
  return { R, ratio };
}
$('race-t').addEventListener('input', () => { raceT = +$('race-t').value / 1000; playing = false; $('race-play').textContent = '▶'; drawRace(theme()); });
$('race-play').addEventListener('click', () => {
  playing = !playing; $('race-play').textContent = playing ? '❚❚' : '▶';
  if (playing) { if (raceT >= 1) raceT = 0; last = performance.now(); requestAnimationFrame(tick); }
});
function tick(now) {
  if (!playing) return;
  raceT = Math.min(1, raceT + (now - last) / 8000); last = now;
  drawRace(theme());
  if (raceT >= 1) { playing = false; $('race-play').textContent = '▶'; return; }
  requestAnimationFrame(tick);
}

function render() {
  state.Sor = Math.min(state.Sor, 1 - state.Siw - 0.01);
  saveShared(state);
  const T = theme();
  const li = lambda(state.k, state.krwMax, state.muInj), lo = lambda(state.k, state.kroMax, state.muO);
  const M = li / lo;
  const regime = M < 0.98 ? ['Favourable (M < 1)', 'good'] : M <= 1.02 ? ['Neutral (M = 1)', ''] : ['Unfavourable (M > 1)', 'bad'];
  Plotly.react($('mob-plot'), [{ type: 'bar', x: ['Injectant behind (λinj)', 'Oil ahead (λo)'], y: [li, lo], marker: { color: [state.muInj > state.muW * 1.05 ? T.poly : T.water, T.oil] }, text: [fx(li, 2), fx(lo, 2)], textposition: 'outside', cliponaxis: false, hovertemplate: '%{y:.3f} mD/cP<extra></extra>' }],
    playout(T, '', 'Mobility (mD/cP)', { showlegend: false, yaxis: { rangemode: 'tozero' } }), PCONFIG);
  $('mob-ro').innerHTML = ro([['λinj = k krw/μinj', `${fx(li, 3)} mD/cP`], ['λo = k kro/μo', `${fx(lo, 3)} mD/cP`], ['M = λinj/λo', fx(M, 3), 'big'], ['', regime[0], regime[1]]]);

  // polymer target
  const muT = (state.krwMax * state.muO) / (state.kroMax * state.Mtarget);
  const rows = [['Water', fx(state.muW, 2), fx(lambda(state.k, state.krwMax, state.muW), 2), fx(lambda(state.k, state.krwMax, state.muW) / lo, 3)],
    ['Current injectant', fx(state.muInj, 2), fx(li, 2), fx(M, 3)],
    ['Target', fx(muT, 2), fx(lambda(state.k, state.krwMax, muT), 2), fx(state.Mtarget, 2)]];
  $('poly-tbl').innerHTML = table(['Injectant', 'μinj (cP)', 'λinj (mD/cP)', 'M'], rows) + `<div class="readouts"><span class="ro big good"><i>μinj for M = ${fx(state.Mtarget, 2)}</i> ${fx(muT, 2)} cP</span></div>`;

  // pressure cost
  const lw = lambda(state.k, state.krwMax, state.muW);
  const xs = [], ratio = [];
  for (let i = 0; i <= 50; i++) { const x = i / 50; xs.push(x); ratio.push(resistance(x, 1, li, lo) / resistance(x, 1, lw, lo)); }
  const rNow = resistance(state.xfCost, 1, li, lo) / resistance(state.xfCost, 1, lw, lo);
  Plotly.react($('cost-plot'), [
    { x: xs, y: ratio, mode: 'lines', line: { color: T.poly, width: 2.5 }, name: 'ΔP ratio', hovertemplate: 'xf/L %{x:.2f}: %{y:.3f}<extra></extra>' },
    { x: [state.xfCost], y: [rNow], mode: 'markers', marker: { size: 10, color: T.fg }, hoverinfo: 'skip' },
  ], playout(T, 'Front position xf / L', 'ΔP(injectant) / ΔP(water)', { showlegend: false, yaxis: { rangemode: 'tozero' } }), PCONFIG);
  $('cost-ro').innerHTML = ro([['R water', fx(resistance(state.xfCost, 1, lw, lo), 4)], ['R injectant', fx(resistance(state.xfCost, 1, li, lo), 4)], ['Extra pressure', `${fx((rNow - 1) * 100, 1)} %`, rNow > 1.01 ? 'bad' : 'good']]);

  // contact
  const Soi = 1 - state.Siw, Sor = state.Sor, c = state.contact;
  const disp = c * (Soi - Sor), frac = disp / (100 * Soi);
  $('contact-svg').innerHTML = `<rect x="20" y="25" width="${3.6 * c}" height="50" fill="var(--water)" opacity="0.8"/><rect x="${20 + 3.6 * c}" y="25" width="${3.6 * (100 - c)}" height="50" fill="var(--oil)" opacity="0.8"/>
    <text x="20" y="18" font-size="12" fill="var(--muted)">Contacted: oil falls from ${fx(Soi, 2)} to ${fx(Sor, 2)}</text><text x="380" y="98" text-anchor="end" font-size="12" fill="var(--muted)">Uncontacted: oil stays at ${fx(Soi, 2)}</text>`;
  $('contact-ro').innerHTML = ro([['Oil displaced', `${fx(disp, 1)} units`], ['Fraction of initial oil', `${fx(frac * 100, 1)} %`, 'big good']]);

  const race = drawRace(T);
  $('calc').innerHTML = [
    `<p class="intro">Chapter 4 equations with your current values (k in mD, μ in cP, so λ is in mD/cP).</p>`,
    stepM('mob', 1, 'Mobility and mobility ratio (slides 4–6)', [
      eq(`λinj = k krw/μinj = ${state.k} × ${state.krwMax} / ${state.muInj} = ${fx(li, 3)} mD/cP`),
      eq(`λo = k kro/μo = ${state.k} × ${state.kroMax} / ${state.muO} = ${fx(lo, 3)} mD/cP`),
      eq(`M = λinj,behind / λo,ahead = ${fx(li, 3)} / ${fx(lo, 3)} = ${fx(M, 4)}  → ${regime[0]}`),
    ].join('')),
    stepM('race', 2, 'Does a protrusion grow? (slides 11–13)', [
      eq(`R = xf/λinj + (L − xf)/λo, with L = 1`),
      eq(`Reference xf = 0.40: R = 0.40/${fx(li, 3)} + 0.60/${fx(lo, 3)} = ${fx(resistance(0.4, 1, li, lo), 5)}`),
      eq(`Advanced xf = 0.45: R = 0.45/${fx(li, 3)} + 0.55/${fx(lo, 3)} = ${fx(resistance(0.45, 1, li, lo), 5)}`),
      eq(`u_advanced/u_reference = R_reference/R_advanced = ${fx(resistance(0.4, 1, li, lo) / resistance(0.45, 1, li, lo), 4)}`),
    ].join('')),
    stepM('poly', 3, 'Viscosity for a target M (slides 17–18)', eq(`μinj = krw μo/(kro M) = (${state.krwMax} × ${state.muO})/(${state.kroMax} × ${fx(state.Mtarget, 2)}) = ${fx(muT, 3)} cP`)),
    stepM('cost', 4, `Pressure cost at constant rate, xf/L = ${fx(state.xfCost, 2)} (slide 19)`, eq(`ΔP_injectant/ΔP_water = R_injectant/R_water = ${fx(resistance(state.xfCost, 1, li, lo), 4)} / ${fx(resistance(state.xfCost, 1, lw, lo), 4)} = ${fx(rNow, 3)}`)),
    stepM('contact', 5, 'Contact and recovery (slide 16)', eq(`Oil displaced = contacted PV × (Soi − Sor) = ${c} × (${fx(Soi, 2)} − ${fx(Sor, 2)}) = ${fx(disp, 2)} units  → ${fx(disp, 2)}/${fx(100 * Soi, 1)} = ${fx(frac * 100, 1)} % of initial oil`)),
    stepM('race', 6, 'Front movement used in the animation', eq(`dxf/dt = u/(φ ΔS),  u = ΔP / [xf/λinj + (L − xf)/λo],  ΔS = 1 − Swi − Sor = ${fx(1 - state.Siw - state.Sor, 2)}\nThis is the two-zone resistance model of slide 11 with the water balance of Chapter 5 (slide 57).`)),
  ].join('');
  void race;
}
render();
