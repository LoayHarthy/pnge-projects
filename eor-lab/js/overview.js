import { renderHeader, loadShared, saveShared, SHARED_DEFAULTS, buildPanel, setupTabs, onThemeChange, fx, eq, step, table } from '../shared/common.js?v=4';

renderHeader('index.html');
const S = loadShared();
const state = { ...S, Ev: 0.7 };
const groups = [{ id: 'rock', title: 'Rock and saturations' }, { id: 'sweep', title: 'Sweep' }];
const defs = [
  { k: 'Siw', g: 'rock', sym: 'Swi', nm: 'Initial water saturation', u: 'fraction', r: [0.05, 0.6, 0.01], shared: true, help: 'Initial oil Soi = 1 − Swi.' },
  { k: 'Sor', g: 'rock', sym: 'Sor', nm: 'Residual oil in swept rock', u: 'fraction', r: [0, 0.6, 0.01], shared: true },
  { k: 'Ev', g: 'sweep', sym: 'EV', nm: 'Volumetric sweep efficiency', u: 'fraction', r: [0, 1, 0.01], help: 'Fraction of the reservoir the injected fluid contacts (Chapter 5 calculates it).' },
];
const panel = buildPanel(document.getElementById('panel'), groups, defs, state, render);
document.getElementById('examples').innerHTML = '<span class="lbl">Slide example</span><button type="button" class="ghost small" id="ex29">Slide 29: Soi 0.6, Sor 0.3, EV 0.7</button>';
document.getElementById('ex29').addEventListener('click', () => { Object.assign(state, { Siw: 0.4, Sor: 0.3, Ev: 0.7 }); panel.sync(); render(); });
document.getElementById('reset').addEventListener('click', () => { Object.assign(state, SHARED_DEFAULTS, { Ev: 0.7 }); panel.sync(); render(); });
setupTabs();
onThemeChange(render);

function render() {
  state.Sor = Math.min(state.Sor, 1 - state.Siw - 0.01);
  saveShared(state);
  const Soi = 1 - state.Siw, Sor = state.Sor, Ev = state.Ev;
  const ED = (Soi - Sor) / Soi, E = ED * Ev;
  const parts = [
    ['Produced oil', Ev * (Soi - Sor), 'var(--oil)'],
    ['Residual oil in swept rock', Ev * Sor, 'color-mix(in srgb, var(--oil) 45%, var(--surface))'],
    ['Bypassed oil (not contacted)', (1 - Ev) * Soi, 'color-mix(in srgb, var(--oil) 20%, var(--surface-2))'],
    ['Initial water', state.Siw, 'var(--water)'],
  ];
  let x = 20;
  const W = 760;
  let svg = '';
  parts.forEach(([name, v, c], i) => {
    const w = v * W;
    svg += `<rect x="${x}" y="30" width="${Math.max(0, w - 2)}" height="56" rx="4" fill="${c}" stroke="var(--line)"/>`;
    if (w > 70) svg += `<text x="${x + w / 2}" y="63" text-anchor="middle" font-size="13" fill="var(--fg)">${(v * 100).toFixed(0)}</text>`;
    svg += `<rect x="${20 + i * 190}" y="108" width="12" height="12" rx="3" fill="${c}" stroke="var(--line)"/><text x="${38 + i * 190}" y="119" font-size="12" fill="var(--muted)">${name}</text>`;
    x += w;
  });
  svg += `<text x="20" y="20" font-size="12" fill="var(--muted)">100 pore-volume units</text>`;
  document.getElementById('ov-bar').innerHTML = svg;
  document.getElementById('ov-ro').innerHTML = [
    ['Soi', fx(Soi, 2)], ['E_D = (Soi − Sor)/Soi', fx(ED, 3)], ['E_V', fx(Ev, 2)], ['E = E_D × E_V', fx(E, 3)],
    ['Oil left behind', `${fx((1 - E) * 100, 1)} % of OOIP`],
  ].map(([k, v], i) => `<span class="ro${i === 3 ? ' big good' : ''}"><i>${k}</i> ${v}</span>`).join('');

  document.getElementById('calc').innerHTML = [
    `<p class="intro">Chapter 1 equations with your current values.</p>`,
    step(1, 'Microscopic displacement efficiency (Eq. 2)', eq(`E_D = (Soi − Sor)/Soi = (${fx(Soi, 2)} − ${fx(Sor, 2)})/${fx(Soi, 2)} = ${fx(ED, 4)}`)),
    step(2, 'Overall recovery (Eq. 1)', eq(`E = E_D × E_V = ${fx(ED, 4)} × ${fx(Ev, 2)} = ${fx(E, 4)}`)),
    step(3, 'Where the initial oil goes (per unit pore volume)', table(['Part', 'Equation', 'Value'], [
      ['Produced', 'E_V (Soi − Sor)', fx(Ev * (Soi - Sor), 4)],
      ['Residual in swept rock', 'E_V · Sor', fx(Ev * Sor, 4)],
      ['Bypassed', '(1 − E_V) Soi', fx((1 - Ev) * Soi, 4)],
      ['Total = Soi', '', fx(Soi, 4)],
    ])),
  ].join('');
}
render();
