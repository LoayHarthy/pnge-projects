// Shared pieces for every EOR Lab page: navigation, theme, shared rock/fluid values,
// the slider+number parameter panel, Plotly theming and calculation-sheet helpers.

export const SHARED_DEFAULTS = { Siw: 0.30, Sor: 0.30, krwMax: 0.20, kroMax: 0.80, muW: 1, muO: 40 };
const KEY = 'eorlab-shared-v1';

export function loadShared() {
  try { return { ...SHARED_DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return { ...SHARED_DEFAULTS }; }
}
export function saveShared(s) {
  const out = {};
  for (const k of Object.keys(SHARED_DEFAULTS)) out[k] = s[k];
  try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* storage unavailable */ }
}
export const mobilityRatio = (s) => (s.krwMax / s.muW) / (s.kroMax / s.muO);

export const PAGES = [
  ['index.html', 'Overview', 'Ch 1'],
  ['pore.html', 'Pore scale', 'Ch 2'],
  ['displacement/index.html', 'Displacement', 'Ch 3'],
  ['mobility.html', 'Mobility ratio', 'Ch 4'],
  ['sweep.html', 'Reservoir sweep', 'Ch 5'],
];

/** Header with chapter navigation and theme switch. base = '' or '../' */
export function renderHeader(active, base = '') {
  const host = document.getElementById('site-header');
  host.innerHTML = `
  <header class="topbar">
    <a class="brand" href="${base}index.html">
      <span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" width="28" height="28"><rect x="2" y="9" width="28" height="14" rx="7" fill="var(--oil)"/><rect x="2" y="9" width="17" height="14" rx="7" fill="var(--water)"/><rect x="14" y="9" width="5" height="14" fill="var(--water)"/></svg></span>
      <span><b class="brand-name">EOR Lab</b><span class="sub">Secondary &amp; enhanced oil recovery</span></span>
    </a>
    <div class="theme" role="radiogroup" aria-label="Colour theme">
      <button type="button" class="theme-btn" role="radio" data-theme-set="light" aria-checked="false">Light</button>
      <button type="button" class="theme-btn" role="radio" data-theme-set="dark" aria-checked="false">Dark</button>
      <button type="button" class="theme-btn" role="radio" data-theme-set="auto" aria-checked="true">Auto</button>
    </div>
  </header>
  <nav class="chapnav" aria-label="Chapters">
    ${PAGES.map(([href, name, ch]) => `<a href="${base}${href}" class="${href === active ? 'on' : ''}"${href === active ? ' aria-current="page"' : ''}><small>${ch}</small>${name}</a>`).join('')}
  </nav>`;
  const apply = (choice) => {
    const root = document.documentElement;
    if (choice === 'light' || choice === 'dark') root.setAttribute('data-theme', choice); else root.removeAttribute('data-theme');
    host.querySelectorAll('.theme-btn').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeSet === choice)));
    try { localStorage.setItem('bl-theme', choice); } catch (e) { /* ignore */ }
  };
  host.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => apply(b.dataset.themeSet)));
  let saved = 'auto';
  try { saved = localStorage.getItem('bl-theme') || 'auto'; } catch (e) { /* ignore */ }
  apply(saved);
}

/** Call fn whenever the colour theme changes. */
export function onThemeChange(fn) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', fn);
  new MutationObserver(fn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

/**
 * Parameter panel. defs: [{k, sym, nm, u, r:[min,max,step], help, shared}]
 * groups: [{id, title, note}]; state object is mutated; onChange called (rAF-throttled).
 */
export function buildPanel(host, groups, defs, state, onChange) {
  host.innerHTML = '';
  let pending = false;
  const fire = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; onChange(); }); };
  for (const g of groups) {
    const det = document.createElement('details');
    det.className = 'group'; det.open = true;
    if (g.m) det.dataset.m = g.m;
    det.innerHTML = `<summary>${g.title}</summary>${g.note ? `<p class="gnote">${g.note}</p>` : ''}`;
    for (const d of defs.filter((q) => q.g === g.id)) {
      const row = document.createElement('div');
      row.className = 'param'; row.dataset.key = d.k;
      const [mn, mx, st] = d.r;
      row.innerHTML = `
        <div class="pl"><span class="sym">${d.sym}</span><span class="nm" title="${d.nm}">${d.nm}${d.shared ? ' <i class="shared-tag" title="Shared with the other chapters">shared</i>' : ''}</span></div>
        <div class="num"><input type="number" id="n-${d.k}" step="any" aria-label="${d.nm}"></div>
        <input type="range" id="r-${d.k}" min="${mn}" max="${mx}" step="${st}" aria-label="${d.nm} slider">
        <div class="unit">${d.u || ''}</div>
        ${d.help ? `<p class="help">${d.help}</p>` : ''}`;
      const num = row.querySelector('input[type=number]'), rng = row.querySelector('input[type=range]');
      num.addEventListener('change', () => { const x = parseFloat(num.value); if (isFinite(x)) { state[d.k] = x; rng.value = x; fire(); } });
      rng.addEventListener('input', () => { state[d.k] = parseFloat(rng.value); num.value = rng.value; fire(); });
      det.appendChild(row);
    }
    host.appendChild(det);
  }
  const sync = () => {
    for (const d of defs) {
      const n = document.getElementById(`n-${d.k}`), r = document.getElementById(`r-${d.k}`);
      if (!n) continue;
      if (document.activeElement !== n) n.value = +(+state[d.k]).toPrecision(6);
      r.value = state[d.k];
    }
  };
  sync();
  return { sync };
}

/** Tabs: buttons [data-tab] and panels #panel-<name>. */
export function setupTabs(onShow) {
  const tabs = document.querySelectorAll('[role=tab]');
  tabs.forEach((t) => t.addEventListener('click', () => {
    tabs.forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    tabs.forEach((x) => { const p = document.getElementById(`panel-${x.dataset.tab}`); if (p) p.hidden = x !== t; });
    onShow && onShow(t.dataset.tab);
    window.dispatchEvent(new Event('resize'));
  }));
}

// ---------- Plotly theming ----------
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export function theme() {
  const T = { bg: css('--surface'), fg: css('--fg'), muted: css('--muted'), grid: css('--grid'), line: css('--line'),
    water: css('--water'), oil: css('--oil'), tracer: css('--tracer'), poly: css('--polymer'), front: css('--front'), bank: css('--bank'), rock: css('--rock') };
  for (let i = 1; i <= 7; i++) T['c' + i] = css('--c' + i);
  return T;
}
export const alpha = (hex, a) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
export const PCONFIG = { displaylogo: false, responsive: true, displayModeBar: 'hover', modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d', 'toggleSpikelines'] };
export function playout(T, xTitle, yTitle, extra = {}) {
  return {
    paper_bgcolor: T.bg, plot_bgcolor: T.bg,
    font: { family: 'IBM Plex Sans, system-ui, sans-serif', size: 12, color: T.fg },
    margin: { l: 56, r: 14, t: 10, b: 44, ...extra.margin },
    xaxis: { title: { text: xTitle, font: { size: 12, color: T.muted } }, gridcolor: T.grid, zeroline: false, linecolor: T.line, tickfont: { color: T.muted }, ...extra.xaxis },
    yaxis: { title: { text: yTitle, font: { size: 12, color: T.muted } }, gridcolor: T.grid, zeroline: false, linecolor: T.line, tickfont: { color: T.muted }, ...extra.yaxis },
    legend: { orientation: 'h', x: 0, y: 1.02, yanchor: 'bottom', font: { size: 11 }, bgcolor: 'rgba(0,0,0,0)', ...extra.legend },
    hovermode: extra.hovermode || 'closest', hoverlabel: { font: { family: 'IBM Plex Mono, monospace', size: 11 } },
    shapes: extra.shapes || [], annotations: extra.annotations || [], showlegend: extra.showlegend !== false,
  };
}

// ---------- calculation sheet helpers ----------
export const fx = (v, d = 3) => (v === null || v === undefined || !isFinite(v) ? '—' : Number(v).toFixed(d));
export function fs(v, sig = 4) {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 1e6 || a < 1e-3) return v.toExponential(3);
  const d = Math.max(0, sig - 1 - Math.floor(Math.log10(a)));
  return Number(v.toFixed(Math.min(d, 6))).toLocaleString('en-US', { maximumFractionDigits: 6 });
}
export const eq = (s, cls = '') => `<div class="eq ${cls}">${s}</div>`;
export const step = (n, title, body) => `<section class="cstep"><div class="n">${n}</div><h3>${title}</h3><div class="body">${body}</div></section>`;
export const table = (head, rows) => `<div class="tbl"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const chartTag = '<span class="chart-tag" title="Value read from a digitized chart in the slides (about 2 significant figures)">chart read</span>';

/** Small in-card slider. Returns HTML; call bindMinis(state, onChange) once after inserting. */
export function mini(k, label, min, max, stepv, unit = '', fmt = null) {
  return `<label class="mini" for="m-${k}"><span>${label}</span><output id="o-${k}" data-unit="${unit}"${fmt ? ` data-fmt="${fmt}"` : ''}></output><input type="range" id="m-${k}" data-k="${k}" min="${min}" max="${max}" step="${stepv}"></label>`;
}
export function bindMinis(state, onChange) {
  let pending = false;
  const fire = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; onChange(); }); };
  const show = (inp) => {
    const k = inp.dataset.k, o = document.getElementById(`o-${k}`);
    const v = state[k], f = o.dataset.fmt;
    o.textContent = `${f === 'exp' ? Number(v).toExponential(1) : +Number(v).toPrecision(4)} ${o.dataset.unit}`.trim();
  };
  const inputs = [...document.querySelectorAll('input[data-k]')];
  inputs.forEach((inp) => {
    inp.value = state[inp.dataset.k]; show(inp);
    inp.addEventListener('input', () => { state[inp.dataset.k] = parseFloat(inp.value); show(inp); fire(); });
  });
  return { sync() { inputs.forEach((inp) => { inp.value = state[inp.dataset.k]; show(inp); }); } };
}

/** step() tagged for one or more method pages. */
export const stepM = (m, ...a) => step(...a).replace('<section class="cstep"', `<section class="cstep" data-m="${m}"`);

/**
 * One page per method inside a chapter. The method buttons sit on the right of the chapter row.
 * Content tagged data-m="id1 id2" shows only on those pages; untagged content always shows.
 */
export function setupSubpages(models, onChange) {
  const nav = document.createElement('div');
  nav.className = 'subnav'; nav.setAttribute('role', 'navigation'); nav.setAttribute('aria-label', 'Methods in this chapter');
  nav.innerHTML = models.map((m) => `<a href="#${m.id}" data-sub="${m.id}">${m.label}</a>`).join('');
  document.querySelector('.chapnav').appendChild(nav);
  const style = document.createElement('style');
  document.head.appendChild(style);
  document.querySelectorAll('.cards').forEach((c) => c.classList.add('single'));
  const show = () => {
    const id = models.some((m) => m.id === location.hash.slice(1)) ? location.hash.slice(1) : models[0].id;
    style.textContent = `[data-m]:not([data-m~="${id}"]) { display: none !important; }`;
    nav.querySelectorAll('a').forEach((a) => { const on = a.dataset.sub === id; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const t = models.find((m) => m.id === id);
    const h = document.getElementById('method-title'); if (h) h.textContent = t.label;
    onChange && onChange(id);
    setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
  };
  window.addEventListener('hashchange', show);
  show();
}
