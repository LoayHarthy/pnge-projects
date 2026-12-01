/* global Plotly */
import { stepM, setupSubpages, renderHeader, loadShared, saveShared, SHARED_DEFAULTS, mobilityRatio, buildPanel, setupTabs, onThemeChange, bindMinis, theme, playout, PCONFIG, alpha, fx, fs, eq, step, table, chartTag } from '../shared/common.js?v=3';
import * as S from './sweepcalc.js?v=3';
import { FIG410, eaBT, eaFromFw } from './charts.js?v=3';

renderHeader('sweep.html');
const LOCAL = {
  Vp: 1000, Bo: 1, vbEa: 0.7, vbEi: 1, vbEvA: 0.85, vbSorB: 0.15,
  acres: 20, hfs: 20, phifs: 0.2, kfs: 50, dpfs: 1250, rw: 0.5, WOR: 20,
  Fi: 1, muS: 0.04,
  Lly: 350, Wly: 100, phily: 0.18, dPly: 500, muInj: 1,
  uFt: 0.075, Lg: 300, hg: 10, kg: 200, drho: 0.15, muOg: 2.3, Mg: 1, kV: 50, Aflow: 1000, Vpg: 100000, Np0: 100000,
};
const LAYERS0 = [{ k: 100, h: 5 }, { k: 20, h: 5 }];
const state = { ...loadShared(), ...LOCAL };
let layers = LAYERS0.map((l) => ({ ...l }));
const groups = [
  { id: 'sh', title: 'Rock and fluids (shared)', note: 'Set M = (krw/μw)/(kro/μo) for the five-spot and layer models.' },
  { id: 'bo', title: 'Oil volume factor' },
  { id: 'vb', m: 'vb', title: 'Volume balance' },
  { id: 'fs', m: 'fs cl', title: 'Five-spot pattern' },
  { id: 'ly', m: 'ly', title: 'Layered reservoir' },
  { id: 'gr', m: 'gr', title: 'Gravity (Craig, Spivak)' },
];
const defs = [
  { k: 'Siw', g: 'sh', sym: 'Swi', nm: 'Initial water saturation', u: 'fraction', r: [0.05, 0.6, 0.01], shared: true, help: 'Soi = 1 − Swi.' },
  { k: 'Sor', g: 'sh', sym: 'Sor', nm: 'Residual oil saturation', u: 'fraction', r: [0, 0.6, 0.01], shared: true },
  { k: 'krwMax', g: 'sh', sym: 'krw', nm: 'Water rel. perm. at Sor', u: '–', r: [0.02, 1, 0.01], shared: true },
  { k: 'kroMax', g: 'sh', sym: 'kro', nm: 'Oil rel. perm. at Swi', u: '–', r: [0.05, 1, 0.01], shared: true },
  { k: 'muW', g: 'sh', sym: 'μw', nm: 'Water viscosity', u: 'cP', r: [0.3, 5, 0.05], shared: true },
  { k: 'muO', g: 'sh', sym: 'μo', nm: 'Oil viscosity', u: 'cP', r: [0.5, 100, 0.5], shared: true },
  { k: 'Vp', g: 'vb', sym: 'Vp', nm: 'Pore volume', u: 'm³', r: [100, 10000, 50] },
  { k: 'Bo', g: 'bo', sym: 'Bo', nm: 'Oil formation volume factor', u: 'res/ST', r: [1, 2, 0.01] },
  { k: 'acres', g: 'fs', sym: 'A', nm: 'Pattern area', u: 'acres', r: [5, 80, 1] },
  { k: 'hfs', g: 'fs', sym: 'h', nm: 'Thickness', u: 'ft', r: [5, 100, 1] },
  { k: 'phifs', g: 'fs', sym: 'φ', nm: 'Porosity', u: 'fraction', r: [0.05, 0.35, 0.01] },
  { k: 'kfs', g: 'fs', sym: 'k', nm: 'Permeability', u: 'mD', r: [5, 500, 5] },
  { k: 'dpfs', g: 'fs', sym: 'Δp', nm: 'Injector–producer pressure drop', u: 'psi', r: [100, 3000, 10] },
  { k: 'rw', g: 'fs', sym: 'rw', nm: 'Wellbore radius', u: 'ft', r: [0.1, 1, 0.01] },
  { k: 'Lly', g: 'ly', sym: 'L', nm: 'Layer length', u: 'ft', r: [50, 2000, 10] },
  { k: 'Wly', g: 'ly', sym: 'W', nm: 'Width', u: 'ft', r: [10, 1000, 10] },
  { k: 'phily', g: 'ly', sym: 'φ', nm: 'Porosity (all layers)', u: 'fraction', r: [0.05, 0.35, 0.01] },
  { k: 'dPly', g: 'ly', sym: 'ΔP', nm: 'Pressure drop (constant)', u: 'psi', r: [50, 3000, 10] },
  { k: 'muInj', g: 'ly', sym: 'μinj', nm: 'Injected fluid viscosity', u: 'cP', r: [0.3, 40, 0.05], help: 'Set above μw to model a polymer solution.' },
  { k: 'Lg', g: 'gr', sym: 'L', nm: 'Flow length', u: 'ft', r: [50, 2000, 10] },
  { k: 'hg', g: 'gr', sym: 'h', nm: 'Thickness', u: 'ft', r: [2, 200, 1] },
  { k: 'kg', g: 'gr', sym: 'kH', nm: 'Horizontal permeability', u: 'mD', r: [10, 2000, 10] },
  { k: 'kV', g: 'gr', sym: 'kV', nm: 'Vertical permeability', u: 'mD', r: [1, 2000, 1] },
  { k: 'drho', g: 'gr', sym: 'Δρ', nm: 'Density difference', u: 'g/cm³', r: [0.02, 0.8, 0.01] },
  { k: 'muOg', g: 'gr', sym: 'μo', nm: 'Displaced oil viscosity', u: 'cP', r: [0.5, 50, 0.1] },
  { k: 'Mg', g: 'gr', sym: 'M', nm: 'Mobility ratio for the charts', u: '–', r: [0.05, 20, 0.05] },
  { k: 'Aflow', g: 'gr', sym: 'Aflow', nm: 'Area normal to flow', u: 'ft²', r: [100, 20000, 100] },
  { k: 'Vpg', g: 'gr', sym: 'Vp', nm: 'Pore volume', u: 'bbl', r: [1000, 1000000, 1000] },
  { k: 'Np0', g: 'gr', sym: 'Np,bt,0', nm: 'No-gravity breakthrough recovery', u: 'STB', r: [1000, 1000000, 1000], help: 'Spivak needs this baseline from a model of the same system.' },
];
const panel = buildPanel(document.getElementById('panel'), groups, defs, state, render);
const minis = bindMinis(state, render);
const EX = [
  ['Case P', { Vp: 1000, Siw: 0.4, Sor: 0.25, vbEa: 0.7, vbEi: 1, Bo: 1.25, vbEvA: 0.85, vbSorB: 0.15 }, null, 'vb'],
  ['Ex. 1: five-spot, WOR 20', { acres: 20, hfs: 20, phifs: 0.2, kfs: 50, dpfs: 1250, rw: 0.5, Bo: 1, Siw: 0.2, Sor: 0.25, krwMax: 0.27, kroMax: 0.94, muO: 10, muW: 1, WOR: 20 }, null, 'fs'],
  ['Ex. 2: Claridge', { acres: 20, hfs: 20, phifs: 0.2, Siw: 0.25, Sor: 0, muO: 2, muS: 0.04, Fi: 1, Bo: 1 }, null, 'cl'],
  ['Case L: water', { Lly: 350, Wly: 100, phily: 0.18, dPly: 500, krwMax: 0.27, kroMax: 0.94, muO: 20, muW: 1, muInj: 1, Siw: 0.2, Sor: 0.25 }, [{ k: 100, h: 5 }, { k: 20, h: 5 }], 'ly'],
  ['Case L: M = 1', { Lly: 350, Wly: 100, phily: 0.18, dPly: 500, krwMax: 0.27, kroMax: 0.94, muO: 20, muW: 1, muInj: 5.745, Siw: 0.2, Sor: 0.25 }, [{ k: 100, h: 5 }, { k: 20, h: 5 }], 'ly'],
  ['Ex. 3: three layers', { krwMax: 0.27, kroMax: 0.94, muO: 20, muInj: 5.745 }, [{ k: 300, h: 5 }, { k: 100, h: 5 }, { k: 30, h: 5 }], 'ly'],
  ['Ex. 7: layered five-spot', { krwMax: 0.4, kroMax: 0.98, muW: 1, muO: 2.5, muInj: 1, Siw: 0.25, Sor: 0.3 }, [{ k: 150, h: 8 }, { k: 60, h: 12 }], 'ly'],
  ['Ex. 4: Craig', { uFt: 0.075, Lg: 300, hg: 10, kg: 200, drho: 0.15, muOg: 2.3, Mg: 1, Vpg: 100000, Siw: 0.25, Sor: 0, Bo: 1 }, null, 'gr'],
  ['Ex. 5: Spivak', { uFt: 0.00822, Aflow: 1000, kg: 200, kV: 50, drho: 0.15, muOg: 5, Mg: 5, Np0: 100000 }, null, 'gr'],
  ['Case G: pressure scales', { uFt: 0.2835, Lg: 328.1, hg: 32.81, kg: 1013, drho: 0.15, muOg: 2 }, null, 'gr'],
];
document.getElementById('examples').innerHTML = '<span class="lbl">Slide examples</span>' + EX.map(([n, , , m], i) => `<button type="button" class="ghost small" data-ex="${i}" data-m="${m}">${n}</button>`).join('');
document.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => {
  const [, vals, ly] = EX[+b.dataset.ex];
  Object.assign(state, vals);
  if (ly) { layers = ly.map((l) => ({ ...l })); lyT = 0; buildLayerTable(); }
  panel.sync(); minis.sync(); render();
}));
document.getElementById('reset').addEventListener('click', () => { Object.assign(state, SHARED_DEFAULTS, LOCAL); layers = LAYERS0.map((l) => ({ ...l })); lyT = 0; buildLayerTable(); panel.sync(); minis.sync(); render(); });
setupTabs();
onThemeChange(render);
setupSubpages([{ id: 'vb', label: 'Volume balance' }, { id: 'fs', label: 'Five-spot (Caudle–Witte)' }, { id: 'cl', label: 'Miscible (Claridge)' }, { id: 'ly', label: 'Layers (Dykstra–Parsons)' }, { id: 'gr', label: 'Gravity (Craig, Spivak)' }]);
const $ = (id) => document.getElementById(id);
const ro = (items) => items.map(([k, v, c]) => `<span class="ro ${c || ''}"><i>${k}</i> ${v}</span>`).join('');

// ---------- layer table ----------
function buildLayerTable() {
  const rows = layers.map((l, i) => `<tr><td>Layer ${i + 1}</td><td><input type="number" data-i="${i}" data-f="k" value="${l.k}" step="any" aria-label="Layer ${i + 1} permeability"></td><td><input type="number" data-i="${i}" data-f="h" value="${l.h}" step="any" aria-label="Layer ${i + 1} thickness"></td><td>${layers.length > 1 ? `<button type="button" class="ghost small" data-del="${i}">Remove</button>` : ''}</td></tr>`).join('');
  $('ly-table').innerHTML = `<table><thead><tr><th></th><th>k (mD)</th><th>h (ft)</th><th></th></tr></thead><tbody>${rows}</tbody></table>${layers.length < 6 ? '<button type="button" class="ghost small" id="ly-add">Add layer</button>' : ''}`;
  $('ly-table').querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (v > 0) { layers[+inp.dataset.i][inp.dataset.f] = v; render(); } }));
  $('ly-table').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { layers.splice(+b.dataset.del, 1); buildLayerTable(); render(); }));
  const add = $('ly-add'); if (add) add.addEventListener('click', () => { layers.push({ k: 50, h: 5 }); buildLayerTable(); render(); });
}
buildLayerTable();

// ---------- five-spot plan view (schematic shape, exact area) ----------
function drawFiveSpot(Ea, M) {
  const cv = $('fs-canvas'), ctx = cv.getContext('2d');
  const N = cv.width, css = getComputedStyle(document.documentElement);
  const col = (n) => css.getPropertyValue(n).trim();
  const lobes = 0.15 + 0.45 * Math.min(1, Math.log10(1 + M) / 1.3); // stronger fingers toward producers at high M
  const inside = (u, v, s) => { const r = Math.hypot(u, v), th = Math.atan2(v, u); return r <= s * (1 + lobes * Math.cos(4 * th)); };
  const frac = (s) => { let c = 0; const n = 90; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (inside((i + 0.5) / n * 2 - 1, (j + 0.5) / n * 2 - 1, s)) c++; return c / (n * n); };
  let lo = 0, hi = 3;
  for (let k = 0; k < 30; k++) { const m = 0.5 * (lo + hi); if (frac(m) < Ea) lo = m; else hi = m; }
  const s = 0.5 * (lo + hi);
  const img = ctx.createImageData(N, N);
  const hex = (h) => { const x = parseInt(h.replace('#', ''), 16); return [(x >> 16) & 255, (x >> 8) & 255, x & 255]; };
  const cw = hex(col('--water')), co = hex(col('--oil'));
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const w = inside(i / N * 2 - 1, j / N * 2 - 1, s), c = w ? cw : co, p = (j * N + i) * 4;
    img.data[p] = c[0]; img.data[p + 1] = c[1]; img.data[p + 2] = c[2]; img.data[p + 3] = w ? 235 : 110;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = col('--fg');
  const well = (x, y, f) => { ctx.beginPath(); ctx.arc(x, y, 14, 0, 2 * Math.PI); ctx.fillStyle = f; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = col('--surface'); ctx.stroke(); };
  [[16, 16], [N - 16, 16], [16, N - 16], [N - 16, N - 16]].forEach(([x, y]) => well(x, y, col('--fg')));
  well(N / 2, N / 2, col('--water'));
  ctx.font = '600 26px IBM Plex Sans, sans-serif'; ctx.fillStyle = col('--fg');
  ctx.fillText(`E_A = ${Ea.toFixed(2)}`, 34, N - 34);
}

function render() {
  state.Sor = Math.min(state.Sor, 1 - state.Siw - 0.01);
  saveShared(state);
  const T = theme();
  const Soi = 1 - state.Siw, Sor = state.Sor, M = mobilityRatio(state);

  // --- volume balance ---
  const vb = S.volumeBalance({ Vp: state.Vp, Soi, Sor, Ea: state.vbEa, Ei: state.vbEi, Bo: state.Bo });
  const optA = state.Vp * state.vbEvA * (Soi - Sor), optB = state.Vp * vb.Ev * (Soi - Math.min(state.vbSorB, Soi));
  const W = 760, tot = vb.initial;
  const seg = [['Produced', vb.prod, 'var(--oil)'], ['Left in contacted rock (Sor)', vb.inContact, 'color-mix(in srgb, var(--oil) 45%, var(--surface))'], ['Bypassed (not contacted)', vb.outside, 'color-mix(in srgb, var(--oil) 20%, var(--surface-2))']];
  let x = 20, svg = `<text x="20" y="18" font-size="12" fill="var(--muted)">Initial oil ${fs(tot, 4)} m³ (reservoir conditions)</text>`;
  seg.forEach(([n, v, c], i) => {
    const w = (v / tot) * W;
    svg += `<rect x="${x}" y="28" width="${Math.max(0, w - 2)}" height="54" rx="4" fill="${c}" stroke="var(--line)"/>`;
    if (w > 60) svg += `<text x="${x + w / 2}" y="60" text-anchor="middle" font-size="13" fill="var(--fg)">${fs(v, 3)} m³</text>`;
    svg += `<rect x="${20 + i * 250}" y="100" width="12" height="12" rx="3" fill="${c}" stroke="var(--line)"/><text x="${38 + i * 250}" y="111" font-size="12" fill="var(--muted)">${n}</text>`;
    x += w;
  });
  svg += `<text x="20" y="145" font-size="12" fill="var(--fg)">Option A (E_V → ${fx(state.vbEvA, 2)}): ${fs(optA, 4)} m³, extra ${fs(optA - vb.prod, 3)} m³.   Option B (Sor → ${fx(state.vbSorB, 2)}): ${fs(optB, 4)} m³, extra ${fs(optB - vb.prod, 3)} m³.</text>`;
  $('vb-svg').innerHTML = svg;
  $('vb-ro').innerHTML = ro([['E_V = E_A·E_I', fx(vb.Ev, 3)], ['E_D', fx(vb.ED, 3)], ['E = E_V·E_D', fx(vb.E, 3), 'big good'], ['Np = produced/Bo', `${fs(vb.Np, 4)} ST m³`], ['Better option', optB > optA ? 'B: reduce Sor' : 'A: improve contact']]);

  // --- five-spot ---
  const cw = S.caudleWitte({ M, WOR: state.WOR, Aacres: state.acres, h: state.hfs, phi: state.phifs, Soi, Sor, Bo: state.Bo, k: state.kfs, kro: state.kroMax, dp: state.dpfs, muo: state.muO, rw: state.rw });
  drawFiveSpot(cw.Ea, M);
  const Ms = []; for (let i = 0; i <= 80; i++) Ms.push(Math.pow(10, -1 + 4 * i / 80));
  const fsData = FIG410.map((c, i) => ({ x: Ms, y: Ms.map((m) => eaFromFw(m, c.v)),
    mode: 'lines', name: c.v === 0 ? 'breakthrough' : `fw = ${c.v}`, line: { color: alpha(T.water, 0.25 + 0.75 * i / FIG410.length), width: 1.5 }, hovertemplate: `fw ${c.v}: E_A %{y:.2f} at M %{x:.2f}<extra></extra>` }));
  fsData.push({ x: [M], y: [cw.Ea], mode: 'markers', name: 'Your case', marker: { size: 12, color: T.front, line: { color: T.bg, width: 2 } }, hovertemplate: `M ${fx(M, 2)}, E_A ${fx(cw.Ea, 3)}<extra></extra>` });
  Plotly.react($('fs-plot'), fsData, playout(T, 'Mobility ratio M', 'Areal sweep E_A (Fig. 4.10)', { xaxis: { type: 'log', range: [-1, 3] }, yaxis: { range: [0.35, 1.02] }, showlegend: false }), PCONFIG);
  $('fs-ro').innerHTML = ro([['M', fx(M, 3)], ['fw = WOR/(1 + WOR)', fx(cw.fw, 3)], ['E_A (chart read)', fx(cw.Ea, 3), 'big'], ['E_A at breakthrough', fx(cw.EaBT, 3)], ['Np = E_A Vpd/Bo', `${fs(cw.Np, 4)} STB`], ['Fi = Vi/Vpd (chart read)', cw.Fi === null ? 'beyond chart' : fx(cw.Fi, 2)], ['γ (chart read)', fx(cw.gamma, 2)], ['Injection rate q = γ i', `${fs(cw.q, 4)} B/D`], ['qo / qw', `${fs(cw.qo, 3)} / ${fs(cw.qw, 4)} B/D`]]);

  // --- Claridge ---
  const Mm = state.muO / state.muS, cl = S.claridge(Mm, state.Fi), cl1 = S.claridge(1, state.Fi);
  const Fis = [], Rm = [], R1 = [];
  for (let i = 0; i <= 100; i++) { const f = 2 * i / 100; Fis.push(f); Rm.push(S.claridge(Mm, f).R); R1.push(S.claridge(1, f).R); }
  Plotly.react($('cl-plot'), [
    { x: Fis, y: R1, mode: 'lines', name: 'M = 1', line: { color: T.c3, width: 2, dash: 'dash' } },
    { x: Fis, y: Rm, mode: 'lines', name: `M = ${fs(Mm, 3)}`, line: { color: T.c7, width: 2.5 } },
    { x: [state.Fi], y: [cl.R], mode: 'markers', showlegend: false, marker: { size: 10, color: T.fg }, hoverinfo: 'skip' },
  ], playout(T, 'Injected displaceable PV, Fi', 'Recovery R = Np/Vpd', { yaxis: { range: [0, 1.02] }, hovermode: 'x unified' }), PCONFIG);
  const VpBbl = (state.acres * 43560 * state.hfs * state.phifs) / 5.615, VpdMis = VpBbl * Soi;
  $('cl-ro').innerHTML = ro([['M = μo/μs', fs(Mm, 4)], ['Fbt', fx(cl.Fbt, 3)], ['Fμ', fx(cl.Fmu, 3)], ['R', fx(cl.R, 3), 'big'], ['R at M = 1', fx(cl1.R, 3)], ['Np = R Vpd/Bo', `${fs(cl.R * VpdMis / state.Bo, 4)} STB`]]);

  // --- gravity ---
  const cr = S.craig({ uFtDay: state.uFt, muo: state.muOg, L: state.Lg, k: state.kg, drho: state.drho, h: state.hg, M: state.Mg });
  const qBbl = (state.uFt * state.Aflow) / 5.615;
  const sp = S.spivak({ kH: state.kg, kV: state.kV, Aflow: state.Aflow, qBblDay: qBbl, muo: state.muOg, drho: state.drho, M: state.Mg });
  const gs = S.gravityScales({ mu: state.muOg * 1e-3, u: state.uFt * 0.3048 / 86400, L: state.Lg * 0.3048, k: state.kg * 9.869233e-16, drho: state.drho * 1000, H: state.hg * 0.3048 });
  const Ei = Math.min(1, Math.max(0, cr.Ei));
  const H = 100, X0 = 20, X1 = 380, top = 25;
  const poly = Ei >= 0.5 ? `M${X0} ${top} L${X1} ${top + H * (2 - 2 * Ei)} L${X1} ${top + H} L${X0} ${top + H} Z` : `M${X0} ${top + H * (1 - 2 * Ei)} L${X1} ${top + H} L${X0} ${top + H} Z`;
  $('gr-svg').innerHTML = `<rect x="${X0}" y="${top}" width="${X1 - X0}" height="${H}" fill="var(--oil)" opacity="0.5"/><path d="${poly}" fill="var(--water)" opacity="0.85"/><rect x="${X0}" y="${top}" width="${X1 - X0}" height="${H}" fill="none" stroke="var(--muted)"/>
    <text x="${X0}" y="16" font-size="12" fill="var(--muted)">Injector</text><text x="${X1}" y="16" text-anchor="end" font-size="12" fill="var(--muted)">Producer (at breakthrough)</text>
    <text x="200" y="${top + H + 18}" text-anchor="middle" font-size="12" fill="var(--fg)">E_i,bt = ${fx(Ei, 2)}</text>`;
  const Vpd = state.Vpg * (Soi - Sor);
  $('gr-ro').innerHTML = ro([['Δp_v/Δp_g', fs(gs.ratio, 3)], ['Craig R_v/g', fs(cr.Rvg, 3)], ['E_i,bt (chart read)', fx(Ei, 2), 'big'], ['Np,bt = E_i Vpd/Bo', `${fs(Ei * Vpd / state.Bo, 4)} STB`], ['Spivak F_g/v', fs(sp.Fgv, 3)], ["E′ (chart read)", fx(sp.Ep, 2)], ['Np,bt with gravity', `${fs((1 - sp.Ep) * state.Np0, 4)} STB`]]);

  // --- layers ---
  const ly = drawLayers(T, Soi, Sor);

  // --- calculation sheet ---
  const lf = S.layeredFiveSpot(layers, ly.M);
  const yBT = S.dpAtBreakthrough(layers.map((l) => l.k), ly.M);
  $('calc').innerHTML = [
    `<p class="intro">Chapter 5 equations with your current values. Values marked ${chartTag} come from the digitized slide charts.</p>`,
    stepM('vb', 1, 'Volume balance (Case P)', [
      eq(`E_V = E_A × E_I = ${fx(state.vbEa, 2)} × ${fx(state.vbEi, 2)} = ${fx(vb.Ev, 4)}`),
      eq(`V_o,prod = Vp E_V (Soi − Sor) = ${fs(state.Vp, 5)} × ${fx(vb.Ev, 4)} × (${fx(Soi, 2)} − ${fx(Sor, 2)}) = ${fs(vb.prod, 5)} m³`),
      table(['Oil inventory', 'Equation', 'm³'], [['Produced', 'Vp E_V (Soi − Sor)', fs(vb.prod, 5)], ['Remaining in contact', 'Vp E_V Sor', fs(vb.inContact, 5)], ['Remaining outside contact', 'Vp (1 − E_V) Soi', fs(vb.outside, 5)], ['Initial oil', 'Vp Soi', fs(vb.initial, 5)]]),
      eq(`E_D = (Soi − Sor)/Soi = ${fx(vb.ED, 4)}     E = E_V E_D = ${fx(vb.E, 4)}     Np = ${fs(vb.prod, 5)}/${state.Bo} = ${fs(vb.Np, 5)} ST m³`),
      eq(`Option A: ${fs(state.Vp, 5)} × ${fx(state.vbEvA, 2)} × ${fx(Soi - Sor, 2)} = ${fs(optA, 5)} m³     Option B: ${fs(state.Vp, 5)} × ${fx(vb.Ev, 2)} × ${fx(Soi - state.vbSorB, 2)} = ${fs(optB, 5)} m³`),
    ].join('')),
    stepM('fs', 2, 'Five-spot waterflood, Caudle–Witte (Example 1 sequence)', [
      eq(`1. M = (krw/μw)/(kro/μo) = (${state.krwMax}/${state.muW})/(${state.kroMax}/${state.muO}) = ${fx(M, 3)};  fw = WOR/(1 + WOR) = ${fx(cw.fw, 3)}`),
      eq(`2. Fig. 4.10: E_A ≈ ${fx(cw.Ea, 3)}` + ' ' + chartTag),
      eq(`3. Vp = A × 43,560 × h × φ / 5.615 = ${fs(cw.Vp, 6)} bbl;  Vpd = Vp (Soi − Sor) = ${fs(cw.Vpd, 6)} bbl;  Np = E_A Vpd/Bo = ${fs(cw.Np, 5)} STB`),
      eq(`4. Fig. 4.9: Fi ≈ ${cw.Fi === null ? 'beyond the chart' : fx(cw.Fi, 2)} → Vi = Fi Vpd = ${cw.Vi === null ? '—' : fs(cw.Vi, 4)} bbl` + ' ' + chartTag),
      eq(`5. d = √(A/2) = ${fx(cw.d, 1)} ft;  i = 0.001538 k kro h Δp / {μo [log₁₀(d/rw) − 0.2688]} = ${fx(cw.i0, 2)} B/D`),
      eq(`6. Fig. 4.11: γ ≈ ${fx(cw.gamma, 2)} → q = γ i = ${fx(cw.q, 1)} B/D;  qo = q/(1 + WOR) = ${fx(cw.qo, 2)} B/D;  qw = ${fx(cw.qw, 2)} B/D` + ' ' + chartTag),
      eq(`Recovery = E_A (Soi − Sor)/Soi = ${fx(cw.RF, 4)}`),
    ].join('')),
    stepM('cl', 3, 'Miscible flood, Claridge (Example 2)', [
      eq(`M = μo/μs = ${state.muO}/${state.muS} = ${fs(Mm, 4)};  Fbt = √[0.9/(M + 1.1)] = ${fx(cl.Fbt, 4)};  Fμ = [0.78 + 0.22 M^0.25]⁴ = ${fx(cl.Fmu, 4)}`),
      cl.beforeBT ? eq(`Fi = ${fx(state.Fi, 3)} ≤ Fbt → R = Fi = ${fx(cl.R, 4)}`) : eq(`C = (1.6/Fμ^0.61) [(Fi − Fbt)/(1 − Fbt)]^(1.28/Fμ^0.26) = ${fx(cl.C, 4)};  R = (Fbt + C)/(1 + C) = ${fx(cl.R, 4)}`),
      eq(`Vpd = Vp Soi = ${fs(VpdMis, 6)} bbl (Sor = 0 for a miscible flood);  Np = R Vpd/Bo = ${fs(cl.R * VpdMis / state.Bo, 5)} STB`),
    ].join('')),
    stepM('ly', 4, 'Layered reservoir (Case L / Dykstra–Parsons)', [
      eq(`M = (krw/μinj)/(kro/μo) = (${state.krwMax}/${state.muInj})/(${state.kroMax}/${state.muO}) = ${fx(ly.M, 4)};  ΔS = 1 − Swi − Sor = ${fx(1 - state.Siw - Sor, 2)}`),
      eq(`t = φ ΔS [M L x + (1 − M) x²/2] / [6.327 k (krw/μinj) ΔP]     (t days, x and L ft, k darcy, ΔP psi)`),
      table(['Layer', 'k (mD)', 'h (ft)', 'tBT (d)', `x at ${fs(ly.t, 4)} d (ft)`, 'q (B/D)', 'Np (STB)', 'y at first BT'],
        ly.r.layers.map((l, i) => [i + 1, l.k, l.h, fs(l.tbt, 5), fx(l.x, 2), fx(l.q, 4), fs(l.Np, 5), fx(yBT[i], 3)])),
      eq(`E_V = Σ(V_p,i y_i)/ΣV_p,i = ${fx(ly.r.Ev, 4)};  Wi = ${fs(ly.r.Wi, 6)} bbl;  Np = ${fs(ly.r.Np, 6)} STB;  Wp = ${fs(ly.r.Wp, 6)} bbl;  WOR = ${isFinite(ly.r.WOR) ? fx(ly.r.WOR, 3) : '∞'}`),
      eq(`At first breakthrough (slide 69): M y + (1 − M) y²/2 = (k_i/k_fast)(M + 1)/2 → E_i = ${fx(layers.reduce((s, l, i) => s + l.h * yBT[i], 0) / layers.reduce((s, l) => s + l.h, 0), 4)} (pore-volume weighted)`),
    ].join('')),
    stepM('ly', 5, 'Layered five-spot at first breakthrough (Example 7)', [
      eq(`Fig. 4.9 breakthrough curve at M = ${fx(ly.M, 3)}: E_A of the fastest layer ≈ ${fx(lf.Ea1, 3)}` + ' ' + chartTag),
      eq(`E_A,i = (k_i/k_fast) E_A,fast (equal area and φ):  ${lf.Ea.map((e, i) => `layer ${i + 1}: ${fx(e, 3)}`).join(',  ')}`),
      eq(`E_V = Σ(h_i E_A,i)/Σh_i = ${fx(lf.Ev, 4)}`),
    ].join('')),
    stepM('gr', 6, 'Gravity', [
      eq(`Pressure scales (Case G): Δp_v = μuL/k = ${fs(gs.dpv / 1000, 4)} kPa;  Δp_g = Δρ g H = ${fs(gs.dpg / 1000, 4)} kPa;  ratio = ${fs(gs.ratio, 4)}`),
      eq(`Craig: u = ${state.uFt} ft/day ÷ 5.615 = ${fs(cr.u, 4)} B/(D·ft²);  R_v/g = 2,050 u μo L/(k Δρ h) = ${fs(cr.Rvg, 4)};  Fig. 4.17 at M = ${state.Mg}: E_i,bt ≈ ${fx(Ei, 2)}` + ' ' + chartTag),
      eq(`Np,bt = E_i,bt Vpd/Bo = ${fx(Ei, 2)} × ${fs(Vpd, 6)} / ${state.Bo} = ${fs(Ei * Vpd / state.Bo, 5)} STB`),
      eq(`Spivak: q = u × Aflow = ${fs(state.uFt * state.Aflow, 4)} ft³/day;  |Δρ| = 0.433 × ${state.drho} = ${fx(sp.grad, 5)} psi/ft;  F_g/v = 0.00633 √(kV kH) |Δρ| Aflow/(q μo) = ${fs(sp.Fgv, 4)}`),
      eq(`Fig. 4.18 at M = ${state.Mg}: E′ ≈ ${fx(sp.Ep, 2)} → Np,bt,gravity = (1 − E′) Np,bt,0 = ${fs((1 - sp.Ep) * state.Np0, 5)} STB` + ' ' + chartTag),
    ].join('')),
  ].join('');
}

// ---------- layers drawing ----------
let lyT = 0.4, lyPlaying = false, lyLast = 0;
function lyParams() { return { layers, L: state.Lly, W: state.Wly, phi: state.phily, dP: state.dPly, krw: state.krwMax, kro: state.kroMax, muInj: state.muInj, muo: state.muO, dS: Math.max(0.01, 1 - state.Siw - state.Sor) }; }
function drawLayers(T) {
  const p = lyParams();
  const r0 = S.layered(p, 0);
  const tMax = Math.max(...r0.layers.map((l) => l.tbt)) * 1.25;
  const t = lyT * tMax;
  const r = S.layered(p, t);
  const hs = layers.reduce((s, l) => s + l.h, 0);
  const X0 = 90, X1 = 770, Y0 = 10, H = 190;
  let y = Y0, svg = '';
  r.layers.forEach((l, i) => {
    const hpx = (l.h / hs) * H;
    svg += `<rect x="${X0}" y="${y}" width="${X1 - X0}" height="${hpx - 3}" fill="var(--oil)" opacity="0.75"/><rect x="${X0}" y="${y}" width="${(X1 - X0) * l.y}" height="${hpx - 3}" fill="${state.muInj > state.muW * 1.05 ? 'var(--polymer)' : 'var(--water)'}"/>`;
    svg += `<text x="${X0 - 8}" y="${y + hpx / 2 + 4}" text-anchor="end" font-size="12" fill="var(--fg)">${l.k} mD</text>`;
    svg += `<text x="${X1 - 6}" y="${y + hpx / 2 + 4}" text-anchor="end" font-size="11" fill="var(--fg)">${l.water ? 'producing water' : `x/L = ${fx(l.y, 2)}`}</text>`;
    y += hpx;
  });
  $('ly-svg').innerHTML = svg;
  $('ly-time').innerHTML = `<i>t</i> ${fs(t, 4)} days`;
  $('ly-t').value = Math.round(lyT * 1000);
  $('ly-ro').innerHTML = ro([['M', fx(r.M, 3)], ['First breakthrough', `${fs(r.firstBT, 4)} d`], ['E_V', fx(r.Ev, 3), 'big'], ['Np', `${fs(r.Np, 4)} STB`], ['Wi', `${fs(r.Wi, 4)} bbl`], ['WOR', isFinite(r.WOR) ? fx(r.WOR, 2) : 'all layers watered out']]);
  // Np vs Wi, layered and averaged
  const kbar = layers.reduce((s, l) => s + l.k * l.h, 0) / hs;
  const avg = { ...p, layers: [{ k: kbar, h: hs }] };
  const n = 120, a = { x: [], y: [] }, b = { x: [], y: [] };
  for (let i = 0; i <= n; i++) { const tt = tMax * 1.6 * i / n; const q1 = S.layered(p, tt), q2 = S.layered(avg, tt); a.x.push(q1.Wi); a.y.push(q1.Np); b.x.push(q2.Wi); b.y.push(q2.Np); }
  Plotly.react($('ly-plot'), [
    { ...a, mode: 'lines', name: `${layers.length} layers`, line: { color: T.c1, width: 2.5 } },
    { ...b, mode: 'lines', name: `one averaged layer (k̄ = ${fx(kbar, 1)} mD)`, line: { color: T.muted, width: 2, dash: 'dash' } },
    { x: [r.Wi], y: [r.Np], mode: 'markers', showlegend: false, marker: { size: 10, color: T.fg }, hoverinfo: 'skip' },
  ], playout(T, 'Cumulative injection Wi (bbl)', 'Cumulative oil Np (STB)', { yaxis: { rangemode: 'tozero' }, xaxis: { rangemode: 'tozero' } }), PCONFIG);
  return { M: r.M, r, t };
}
$('ly-t').addEventListener('input', () => { lyT = +$('ly-t').value / 1000; lyPlaying = false; $('ly-play').textContent = '▶'; render(); });
$('ly-play').addEventListener('click', () => {
  lyPlaying = !lyPlaying; $('ly-play').textContent = lyPlaying ? '❚❚' : '▶';
  if (lyPlaying) { if (lyT >= 1) lyT = 0; lyLast = performance.now(); requestAnimationFrame(lyTick); }
});
function lyTick(now) {
  if (!lyPlaying) return;
  lyT = Math.min(1, lyT + (now - lyLast) / 8000); lyLast = now;
  drawLayers(theme());
  if (lyT >= 1) { lyPlaying = false; $('ly-play').textContent = '▶'; render(); return; }
  requestAnimationFrame(lyTick);
}
void eaBT;
render();
