import { MODELS } from './ipr.js?v=4';
import { compute, sensitivity, SENS } from './model.js?v=4';
import { createPlots, MODEL_COLOR } from './plots.js?v=4';
import { renderCalc, renderHand, renderNotes } from './calc.js?v=4';

// Defaults: Lecture 3, undersaturated Example 1 (p̄r 4000 psig, pb 2000 psig, test 200 STB/d at 3000 psig).
const DEFAULTS = {
  pr: 4000, pb: 2000, pwfTest: 3000, qTest: 200,
  useTestJ: true, J: 0.2, n: 0.85, skin: 0, re: 1490, rw: 0.328, k: 8, h: 40, muo: 1.2, Bo: 1.2,
  futOn: false, prf: 3000, futMethod: 'first', moRatio: 0.6,
  depth: 8000, tid: 2.441, rough: 0.0006, pwh: 150,
  api: 35, gg: 0.7, gw: 1.07, gor: 400, wc: 0.3, Ts: 80, Tb: 180,
  corr: 'bb', vlpMethod: 'chart', qc: 300,
};

const GROUPS = [
  { id: 'res', title: 'Reservoir & well test', note: 'One stabilized test (q at pwf) anchors every empirical model.' },
  { id: 'mp', title: 'Model parameters', note: 'Only the parameters used by the selected models are shown.' },
  { id: 'fut', title: 'Future IPR', note: 'Predict the IPR when the reservoir pressure has declined.' },
  { id: 'well', title: 'Well & tubing' },
  { id: 'fluid', title: 'Fluids' },
  { id: 'vlpm', title: 'VLP method' },
];
const P_DEFS = [
  { k: 'pr', g: 'res', sym: 'p̄r', nm: 'Average reservoir pressure', u: 'psig', r: [500, 8000, 10] },
  { k: 'pb', g: 'res', sym: 'pb', nm: 'Bubble-point pressure', u: 'psig', r: [0, 8000, 10] },
  { k: 'pwfTest', g: 'res', sym: 'pwf,test', nm: 'Test flowing pressure', u: 'psig', r: [0, 8000, 10] },
  { k: 'qTest', g: 'res', sym: 'qtest', nm: 'Test rate', u: 'STB/d', r: [1, 5000, 1] },
  { k: 'useTestJ', g: 'mp', type: 'check', nm: 'Constant PI: take J from the test', models: ['pi'] },
  { k: 'J', g: 'mp', sym: 'J', nm: 'Productivity index', u: 'STB/d/psi', r: [0.01, 5, 0.01], models: ['pi'], when: (P) => !P.useTestJ },
  { k: 'n', g: 'mp', sym: 'n', nm: 'Fetkovich exponent', u: '–', r: [0.5, 1, 0.01], models: ['fetkovich'], help: '1 = laminar, 0.5 = highly turbulent. Used when p̄r ≤ pb.' },
  { k: 'skin', g: 'mp', sym: 'S', nm: 'Skin factor', u: '–', r: [-5, 20, 0.1], models: ['standing', 'darcy'] },
  { k: 're', g: 'mp', sym: 're', nm: 'Drainage radius', u: 'ft', r: [100, 5000, 10], models: ['standing', 'darcy'] },
  { k: 'rw', g: 'mp', sym: 'rw', nm: 'Wellbore radius', u: 'ft', r: [0.1, 1, 0.001], models: ['standing', 'darcy'] },
  { k: 'k', g: 'mp', sym: 'k', nm: 'Permeability', u: 'md', r: [0.1, 500, 0.1], models: ['darcy'] },
  { k: 'h', g: 'mp', sym: 'h', nm: 'Net pay', u: 'ft', r: [1, 300, 1], models: ['darcy'] },
  { k: 'muo', g: 'mp', sym: 'μo', nm: 'Oil viscosity', u: 'cP', r: [0.1, 50, 0.05], models: ['darcy'] },
  { k: 'Bo', g: 'mp', sym: 'Bo', nm: 'Oil FVF', u: 'rb/STB', r: [1, 2.5, 0.01], models: ['darcy'] },
  { k: 'futOn', g: 'fut', type: 'check', nm: 'Show the future IPR' },
  { k: 'prf', g: 'fut', sym: 'p̄r,f', nm: 'Future reservoir pressure', u: 'psig', r: [100, 8000, 10], when: (P) => P.futOn },
  { k: 'futMethod', g: 'fut', type: 'select', nm: 'Method', when: (P) => P.futOn, options: [['first', '1st approximation (Vogel)'], ['fetkovich', 'Fetkovich: qmax ∝ p̄r³'], ['standing', "Standing's J*"], ['fetkovichC', 'Fetkovich: C ∝ p̄r']] },
  { k: 'moRatio', g: 'fut', sym: 'ratio', nm: '(kro/μoBo)f ÷ (kro/μoBo)p', u: '–', r: [0.05, 1.5, 0.01], when: (P) => P.futOn && P.futMethod === 'standing' },
  { k: 'depth', g: 'well', sym: 'D', nm: 'Well depth (mid-perforation)', u: 'ft', r: [1000, 15000, 50] },
  { k: 'tid', g: 'well', sym: 'd', nm: 'Tubing inside diameter', u: 'in', r: [1, 4.5, 0.001], help: '1.995 = 2⅜-in, 2.441 = 2⅞-in, 2.992 = 3½-in tubing.' },
  { k: 'rough', g: 'well', sym: 'ε', nm: 'Pipe roughness', u: 'in', r: [0.00001, 0.01, 0.00001] },
  { k: 'pwh', g: 'well', sym: 'pwh', nm: 'Wellhead (tubing) pressure', u: 'psig', r: [0, 2000, 5] },
  { k: 'api', g: 'fluid', sym: 'API', nm: 'Oil gravity', u: '°API', r: [10, 55, 0.5] },
  { k: 'gg', g: 'fluid', sym: 'γg', nm: 'Gas specific gravity', u: 'air = 1', r: [0.55, 1.2, 0.01] },
  { k: 'gw', g: 'fluid', sym: 'γw', nm: 'Water specific gravity', u: '–', r: [1, 1.2, 0.01] },
  { k: 'gor', g: 'fluid', sym: 'GOR', nm: 'Producing gas–oil ratio', u: 'scf/STB', r: [0, 3000, 10] },
  { k: 'wc', g: 'fluid', sym: 'WC', nm: 'Water cut', u: 'fraction', r: [0, 0.98, 0.01] },
  { k: 'Ts', g: 'fluid', sym: 'Twh', nm: 'Surface temperature', u: '°F', r: [40, 150, 1] },
  { k: 'Tb', g: 'fluid', sym: 'Tbh', nm: 'Bottom-hole temperature', u: '°F', r: [80, 350, 1] },
  { k: 'corr', g: 'vlpm', type: 'select', nm: 'Pressure-gradient correlation', options: [['bb', 'Beggs & Brill (with slip)'], ['noslip', 'No-slip homogeneous']] },
  { k: 'vlpMethod', g: 'vlpm', type: 'select', nm: 'How pwf is found', options: [['chart', 'Gradient curves (equivalent depth)'], ['direct', 'Direct march from pwh']] },
  { k: 'qc', g: 'vlpm', sym: 'qc', nm: 'Rate for the traverse construction', u: 'STB/d', r: [10, 5000, 5] },
];

const state = { P: { ...DEFAULTS }, mode: 'single', single: 'composite', compare: ['vogel', 'composite', 'wiggins', 'fetkovich'], baseline: null, tab: 'plots', sensKey: 'none', sensVals: '' };
let R = null, plots;
const $ = (id) => document.getElementById(id);
const selected = () => (state.mode === 'single' ? [state.single] : state.compare.length ? state.compare : [state.single]);
const COLORS = MODEL_COLOR;
const f0 = (v) => (v === null || v === undefined || !isFinite(v) ? '—' : Math.round(v).toLocaleString('en-US'));

// ---------- inputs ----------
function buildModelList() {
  const host = $('model-list');
  const multi = state.mode === 'compare';
  host.innerHTML = MODELS.map((m) => {
    const on = multi ? state.compare.includes(m.id) : state.single === m.id;
    return `<label class="model-item${on ? ' on' : ''}" for="mdl-${m.id}">
      <input type="${multi ? 'checkbox' : 'radio'}" name="mdl" id="mdl-${m.id}" value="${m.id}" ${on ? 'checked' : ''}>
      <span class="sw" style="background:var(--${COLORS[m.id]})"></span><span>${m.name}</span></label>`;
  }).join('');
  $('models-note').textContent = multi ? 'Tick two or more models to overlay them on one plot.' : 'Pick one model. Switch to “Compare models” to overlay several.';
  host.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => {
    if (multi) state.compare = [...host.querySelectorAll('input:checked')].map((x) => x.value);
    else state.single = inp.value;
    buildModelList(); applyVisibility(); schedule();
  }));
}

function buildInputs() {
  const host = $('param-groups');
  host.innerHTML = '';
  for (const g of GROUPS) {
    const det = document.createElement('details');
    det.className = 'group'; det.open = true; det.id = `grp-${g.id}`;
    det.innerHTML = `<summary>${g.title}</summary>${g.note ? `<p class="gnote">${g.note}</p>` : ''}`;
    for (const d of P_DEFS.filter((q) => q.g === g.id)) {
      const row = document.createElement('div');
      row.dataset.key = d.k;
      if (d.type === 'check') {
        row.className = 'param inline-check';
        row.innerHTML = `<label class="chk" for="n-${d.k}"><input type="checkbox" id="n-${d.k}"> ${d.nm}</label>`;
        row.querySelector('input').addEventListener('change', (e) => { state.P[d.k] = e.target.checked; applyVisibility(); schedule(); });
      } else if (d.type === 'select') {
        row.className = 'group-select';
        row.innerHTML = `<label for="n-${d.k}">${d.nm}</label><select id="n-${d.k}">${d.options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
        row.querySelector('select').addEventListener('change', (e) => { state.P[d.k] = e.target.value; applyVisibility(); schedule(); });
      } else {
        const [mn, mx, st] = d.r;
        row.className = 'param';
        row.innerHTML = `
          <div class="pl"><span class="sym">${d.sym}</span><span class="nm" title="${d.nm}">${d.nm}</span></div>
          <div class="num"><input type="number" id="n-${d.k}" step="any" aria-label="${d.nm}"></div>
          <input type="range" id="r-${d.k}" min="${mn}" max="${mx}" step="${st}" aria-label="${d.nm} slider">
          <div class="unit">${d.u}</div>
          ${d.help ? `<p class="help">${d.help}</p>` : ''}`;
        const num = row.querySelector('input[type=number]'), rng = row.querySelector('input[type=range]');
        num.addEventListener('change', () => { const x = parseFloat(num.value); if (isFinite(x)) { state.P[d.k] = x; sync(d.k); schedule(); } });
        rng.addEventListener('input', () => { state.P[d.k] = parseFloat(rng.value); num.value = rng.value; schedule(); });
      }
      det.appendChild(row);
    }
    host.appendChild(det);
  }
  P_DEFS.forEach((d) => sync(d.k));
  applyVisibility();
}
function sync(k) {
  const v = state.P[k], n = $(`n-${k}`), r = $(`r-${k}`);
  if (!n) return;
  if (n.type === 'checkbox') n.checked = !!v;
  else if (n.tagName === 'SELECT') n.value = v;
  else if (document.activeElement !== n) n.value = +(+v).toPrecision(6);
  if (r) r.value = v;
}
function applyVisibility() {
  const sel = selected();
  for (const d of P_DEFS) {
    const row = document.querySelector(`[data-key="${d.k}"]`);
    if (!row) continue;
    let show = true;
    if (d.models) show = d.models.some((m) => sel.includes(m));
    if (show && d.when) show = d.when(state.P);
    row.hidden = !show;
  }
  const mp = $('grp-mp');
  if (mp) mp.hidden = ![...mp.querySelectorAll('[data-key]')].some((r) => !r.hidden);
}

// ---------- KPIs ----------
function renderKpis() {
  const k = [];
  const P = state.P;
  if (state.mode === 'single' || R.models.length === 1) {
    const m = R.models[0];
    k.push({ t: 'Operating rate', v: m.op ? `${f0(m.op.q)} <small>STB/d</small>` : 'No flow', s: m.op ? `pwf = ${f0(m.op.pwf)} psig` : 'VLP above IPR', cls: m.op ? 'hl' : 'warn' });
    k.push({ t: 'AOF (qmax)', v: `${f0(m.qmax)} <small>STB/d</small>`, s: m.meta.short });
    if (m.J !== undefined) k.push({ t: 'Productivity index J', v: m.J.toFixed(3), s: 'STB/d/psi' });
    if (m.id === 'standing') k.push({ t: 'Flow efficiency', v: m.FE.toFixed(3), s: `skin S = ${P.skin}` });
    if (m.id === 'fetkovich' && m.C) k.push({ t: 'Fetkovich C', v: m.C.toExponential(3), s: `n = ${P.n}` });
  } else {
    for (const m of R.models) k.push({ t: m.meta.short, v: m.op ? `${f0(m.op.q)} <small>STB/d</small>` : 'No flow', s: m.op ? `pwf ${f0(m.op.pwf)} psig · AOF ${f0(m.qmax)}` : `AOF ${f0(m.qmax)} STB/d`, color: COLORS[m.id] });
  }
  k.push({ t: 'GLR', v: `${f0(R.glr)} <small>scf/STB</small>`, s: `Standing pb ≈ ${f0(R.pbStanding)} psig` });
  if (R.bottom) k.push({ t: 'Flow at bottom hole', cls: 'txt', v: R.bottom.pattern, s: `HL = ${R.bottom.HL.toFixed(2)} · λL = ${R.bottom.lam.toFixed(2)}` });
  if (R.future && R.future.op) k.push({ t: 'Future operating rate', v: `${f0(R.future.op.q)} <small>STB/d</small>`, s: `at p̄r = ${f0(R.future.prf)} psig` });
  $('kpis').innerHTML = k.map((q) => `<div class="kpi ${q.cls || ''}"${q.color ? ` style="border-top:3px solid var(--${q.color})"` : ''}><div class="t">${q.t}</div><div class="v">${q.v}</div><div class="s">${q.s}</div></div>`).join('');
}

// ---------- sensitivity ----------
function buildSens() {
  const sel = $('sens-param');
  sel.innerHTML = Object.entries(SENS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  sel.value = state.sensKey;
  sel.addEventListener('change', () => {
    state.sensKey = sel.value;
    state.sensVals = SENS[sel.value].vals || '';
    $('sens-values').value = state.sensVals;
    $('sens-unit').textContent = SENS[sel.value].unit || '';
    $('sens-values').disabled = sel.value === 'none';
    schedule();
  });
  $('sens-values').disabled = true;
  $('sens-values').addEventListener('change', () => { state.sensVals = $('sens-values').value; schedule(); });
}
function sensValues() {
  return state.sensVals.split(/[,;\s]+/).map(parseFloat).filter((v) => isFinite(v)).slice(0, 6);
}

// ---------- render ----------
function recompute() {
  const P = state.P;
  P.pwfTest = Math.min(P.pwfTest, P.pr - 1);
  R = compute(P, selected());
  const sens = state.sensKey !== 'none' ? sensitivity(P, selected(), state.sensKey, sensValues()) : null;
  renderKpis();
  plots.all(R, sens, state.baseline);
  if (state.tab === 'calc') $('calc').innerHTML = renderCalc(R, COLORS);
  if (state.tab === 'hand') $('hand').innerHTML = renderHand(R);
}
let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; recompute(); });
}

function init() {
  plots = createPlots();
  buildModelList();
  buildInputs();
  buildSens();
  $('notes').innerHTML = renderNotes();

  document.querySelectorAll('.mode-btn').forEach((b) => b.addEventListener('click', () => {
    state.mode = b.dataset.mode;
    document.querySelectorAll('.mode-btn').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    buildModelList(); applyVisibility(); schedule();
  }));
  document.querySelectorAll('[role=tab]').forEach((t) => t.addEventListener('click', () => {
    state.tab = t.dataset.tab;
    document.querySelectorAll('[role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    for (const id of ['plots', 'calc', 'hand', 'notes']) $(`panel-${id}`).hidden = state.tab !== id;
    if (state.tab === 'calc') $('calc').innerHTML = renderCalc(R, COLORS);
    if (state.tab === 'hand') $('hand').innerHTML = renderHand(R);
    if (state.tab === 'plots') window.dispatchEvent(new Event('resize'));
  }));
  $('reset').addEventListener('click', () => { state.P = { ...DEFAULTS }; buildInputs(); schedule(); });
  $('pin').addEventListener('click', () => {
    if (state.baseline) { state.baseline = null; $('pin').textContent = 'Pin as baseline'; $('pin').classList.remove('active'); }
    else {
      state.baseline = { iprs: R.models.map((m) => ({ name: m.meta.short, q: m.curve.q, pwf: m.curve.pwf })), vlp: R.vlp.map((v) => ({ q: v.q, pwf: v.pwf })) };
      $('pin').textContent = 'Clear baseline'; $('pin').classList.add('active');
    }
    schedule();
  });

  const applyThemeChoice = (choice) => {
    const root = document.documentElement;
    if (choice === 'light' || choice === 'dark') root.setAttribute('data-theme', choice); else root.removeAttribute('data-theme');
    document.querySelectorAll('.theme-btn').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeSet === choice)));
    try { localStorage.setItem('bl-theme', choice); } catch (e) { /* storage unavailable */ }
  };
  document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => applyThemeChoice(b.dataset.themeSet)));
  let saved = 'auto';
  try { saved = localStorage.getItem('bl-theme') || 'auto'; } catch (e) { /* ignore */ }
  applyThemeChoice(saved);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', schedule);
  new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  recompute();
}
init();
