/* global Plotly */
import { vogelD } from './ipr.js';

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export function theme() {
  const T = { bg: css('--surface'), fg: css('--fg'), muted: css('--muted'), grid: css('--grid'), line: css('--line'), front: css('--front'), vlp: css('--vlp') };
  for (let i = 1; i <= 7; i++) T['c' + i] = css('--c' + i);
  return T;
}
export const MODEL_COLOR = { pi: 'c1', vogel: 'c2', composite: 'c3', wiggins: 'c4', standing: 'c5', fetkovich: 'c6', darcy: 'c7' };
const alpha = (hex, a) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const CONFIG = { displaylogo: false, responsive: true, displayModeBar: 'hover', modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d', 'toggleSpikelines'] };
const fmt = (v, d = 0) => (v === null || v === undefined || !isFinite(v) ? '—' : Number(v).toFixed(d));

function layout(T, xTitle, yTitle, extra = {}) {
  return {
    paper_bgcolor: T.bg, plot_bgcolor: T.bg,
    font: { family: 'IBM Plex Sans, system-ui, sans-serif', size: 12, color: T.fg },
    margin: { l: 60, r: 16, t: 12, b: 46, ...extra.margin },
    xaxis: { title: { text: xTitle, font: { size: 12, color: T.muted } }, gridcolor: T.grid, zeroline: false, linecolor: T.line, tickfont: { color: T.muted }, ...extra.xaxis },
    yaxis: { title: { text: yTitle, font: { size: 12, color: T.muted } }, gridcolor: T.grid, zeroline: false, linecolor: T.line, tickfont: { color: T.muted }, ...extra.yaxis },
    legend: { orientation: 'h', x: 0, y: 1.02, yanchor: 'bottom', font: { size: 11 }, bgcolor: 'rgba(0,0,0,0)', ...extra.legend },
    hovermode: 'closest', hoverlabel: { font: { family: 'IBM Plex Mono, monospace', size: 11 } },
    shapes: extra.shapes || [], annotations: extra.annotations || [], showlegend: extra.showlegend !== false,
  };
}

export function createPlots() {
  const el = (id) => document.getElementById(id);
  let T = theme();

  function nodal(R, sens, baseline) {
    const P = R.P, data = [], shapes = [], ann = [];
    const yMax = Math.max(P.pr, ...R.vlp.map((v) => Math.min(v.pwf, P.pr * 1.6))) * 1.05;
    let xMax = Math.max(...R.models.map((m) => m.qmax), ...R.vlp.map((v) => v.q)) * 1.02;
    if (sens) xMax = Math.max(xMax, ...sens.out.map((s) => s.model.qmax));

    if (baseline) {
      for (const c of baseline.iprs) data.push({ x: c.q, y: c.pwf, mode: 'lines', name: `Baseline IPR (${c.name})`, line: { color: T.muted, width: 1.5, dash: 'dash' }, hoverinfo: 'skip' });
      data.push({ x: baseline.vlp.map((v) => v.q), y: baseline.vlp.map((v) => v.pwf), mode: 'lines', name: 'Baseline VLP', line: { color: T.muted, width: 1.5, dash: 'dot' }, hoverinfo: 'skip' });
    }
    if (sens) {
      const n = sens.out.length;
      sens.out.forEach((s, i) => {
        const a = 0.3 + 0.7 * (i + 1) / n;
        const lab = `${sens.S.label} = ${s.v}`;
        if (s.side === 'vlp') data.push({ x: s.vlp.map((v) => v.q), y: s.vlp.map((v) => v.pwf), mode: 'lines', name: `VLP · ${lab}`, line: { color: alpha(T.vlp, a), width: 2 }, hovertemplate: `${lab}<br>q = %{x:.0f} STB/d<br>pwf = %{y:.0f} psig<extra></extra>` });
        else data.push({ x: s.ipr.q, y: s.ipr.pwf, mode: 'lines', name: `IPR · ${lab}`, line: { color: alpha(T[MODEL_COLOR[R.models[0].id]], a), width: 2 }, hovertemplate: `${lab}<br>q = %{x:.0f}<br>pwf = %{y:.0f}<extra></extra>` });
        if (s.op) data.push({ x: [s.op.q], y: [s.op.pwf], mode: 'markers+text', text: [`${s.v}`], textposition: 'top right', showlegend: false, marker: { size: 9, color: T.bg, line: { color: T.fg, width: 2 } }, textfont: { size: 10, color: T.muted }, hovertemplate: `${lab}<br>operating q = %{x:.0f} STB/d<br>pwf = %{y:.0f} psig<extra></extra>` });
      });
    }
    // IPR curves
    for (const m of R.models) {
      if (sens && sens.S.side === 'ipr') break;
      const c = T[MODEL_COLOR[m.id]];
      data.push({ x: m.curve.q, y: m.curve.pwf, mode: 'lines', name: `IPR · ${m.meta.short}`, line: { color: c, width: 3 },
        hovertemplate: `${m.meta.short}<br>q = %{x:.0f} STB/d<br>pwf = %{y:.0f} psig<extra></extra>` });
    }
    if (R.future) data.push({ x: R.future.curve.q, y: R.future.curve.pwf, mode: 'lines', name: `Future IPR (p̄r = ${fmt(R.future.prf)} psig)`, line: { color: T.fg, width: 2, dash: 'dash' },
      hovertemplate: 'future<br>q = %{x:.0f}<br>pwf = %{y:.0f}<extra></extra>' });
    // VLP
    if (!(sens && sens.S.side === 'vlp')) data.push({ x: R.vlp.map((v) => v.q), y: R.vlp.map((v) => v.pwf), mode: 'lines', name: `VLP (${P.corr === 'bb' ? 'Beggs & Brill' : 'no-slip'})`, line: { color: T.vlp, width: 3.5 },
      hovertemplate: 'VLP<br>q = %{x:.0f} STB/d<br>pwf = %{y:.0f} psig<extra></extra>' });
    // test point
    data.push({ x: [P.qTest], y: [Math.min(P.pwfTest, P.pr)], mode: 'markers', name: 'Well test', marker: { symbol: 'square', size: 10, color: T.fg }, hovertemplate: 'test<br>q = %{x:.0f}<br>pwf = %{y:.0f}<extra></extra>' });
    // operating points
    if (!sens) {
      const ops = [...R.models.map((m) => [m.op, T[MODEL_COLOR[m.id]], m.meta.short]), ...(R.future ? [[R.future.op, T.fg, 'future']] : [])];
      ops.forEach(([op, c, nm], i) => {
        if (!op) return;
        data.push({ x: [op.q], y: [op.pwf], mode: 'markers', showlegend: false, marker: { size: 13, color: c, line: { color: T.bg, width: 2.5 } },
          hovertemplate: `${nm}: operating point<br>q = %{x:.0f} STB/d<br>pwf = %{y:.0f} psig<extra></extra>` });
        ann.push({ x: op.q, y: op.pwf, text: `${fmt(op.q)} STB/d @ ${fmt(op.pwf)} psig`, showarrow: true, arrowhead: 0, ax: 40, ay: -26 - i * 18, font: { size: 11, color: T.fg }, bgcolor: alpha(T.bg, 0.85), arrowcolor: T.muted });
      });
    }
    const pb = Math.min(P.pb, P.pr);
    shapes.push({ type: 'line', xref: 'paper', yref: 'y', x0: 0, x1: 1, y0: pb, y1: pb, line: { color: T.muted, width: 1, dash: 'dot' } });
    ann.push({ x: 1, xref: 'paper', y: pb, text: `pb = ${fmt(pb)} psig`, showarrow: false, xanchor: 'right', yanchor: 'bottom', font: { size: 11, color: T.muted } });
    Plotly.react(el('p-nodal'), data, layout(T, 'Liquid rate q (STB/d)', 'Bottom-hole flowing pressure pwf (psig)', {
      xaxis: { range: [0, xMax] }, yaxis: { range: [0, yMax] }, shapes, annotations: ann,
      legend: { orientation: 'v', x: 1, y: 1, xanchor: 'right', yanchor: 'top', bgcolor: alpha(T.bg, 0.85), bordercolor: T.line, borderwidth: 1 },
    }), CONFIG);
  }

  function dimless(R) {
    const data = [];
    const xs = Array.from({ length: 101 }, (_, i) => i / 100);
    data.push({ x: xs.map(vogelD), y: xs, mode: 'lines', name: 'Vogel reference', line: { color: T.muted, width: 1.5, dash: 'dot' }, hoverinfo: 'skip' });
    for (const m of R.models) {
      const qm = m.qmax;
      data.push({ x: m.curve.q.map((q) => q / qm), y: m.curve.pwf.map((p) => p / R.P.pr), mode: 'lines', name: m.meta.short, line: { color: T[MODEL_COLOR[m.id]], width: 2.5 },
        hovertemplate: `${m.meta.short}<br>q/qmax = %{x:.3f}<br>pwf/p̄r = %{y:.3f}<extra></extra>` });
    }
    Plotly.react(el('p-dimless'), data, layout(T, 'q / qmax', 'pwf / p̄r', { xaxis: { range: [0, 1.02] }, yaxis: { range: [0, 1.02] } }), CONFIG);
  }

  function traverseFig(R) {
    const P = R.P, data = [], shapes = [], ann = [];
    const n = R.family.length;
    R.family.forEach((g, i) => {
      const hl = Math.abs(g.q - P.qc) < 1e-6;
      data.push({ x: g.tr.p.map((p) => p - 14.7), y: g.tr.z, mode: 'lines', name: `${fmt(g.q)} STB/d${hl ? ' (construction)' : ''}`,
        line: { color: hl ? T.front : alpha(T.vlp, 0.25 + 0.6 * (i + 1) / n), width: hl ? 3 : 1.6 },
        hovertemplate: `${fmt(g.q)} STB/d<br>p = %{x:.0f} psig<br>depth = %{y:.0f} ft<extra></extra>` });
    });
    const c = R.cons;
    const pts = [[P.pwh, 0], [P.pwh, c.zeq], [c.pwf, c.ztot]];
    shapes.push({ type: 'line', x0: P.pwh, x1: P.pwh, y0: 0, y1: c.zeq, line: { color: T.front, width: 1.5, dash: 'dash' } });
    shapes.push({ type: 'line', x0: 0, x1: P.pwh, y0: c.zeq, y1: c.zeq, line: { color: T.front, width: 1.5, dash: 'dash' } });
    shapes.push({ type: 'line', x0: 0, x1: c.pwf, y0: c.ztot, y1: c.ztot, line: { color: T.front, width: 1.5, dash: 'dash' } });
    shapes.push({ type: 'line', x0: c.pwf, x1: c.pwf, y0: c.ztot, y1: 0, line: { color: T.front, width: 1.5, dash: 'dash' } });
    data.push({ x: pts.map((q) => q[0]), y: pts.map((q) => q[1]), mode: 'markers', showlegend: false, marker: { size: 9, color: T.front }, hoverinfo: 'skip' });
    ann.push({ x: P.pwh, y: c.zeq, text: `① pwh ${fmt(P.pwh)} psig → zeq ${fmt(c.zeq)} ft`, showarrow: false, xanchor: 'left', yanchor: 'bottom', xshift: 6, font: { size: 11, color: T.front } });
    ann.push({ x: 0, y: c.ztot, text: `② zeq + D = ${fmt(c.ztot)} ft`, showarrow: false, xanchor: 'left', yanchor: 'bottom', font: { size: 11, color: T.front } });
    ann.push({ x: c.pwf, y: c.ztot, text: `③ pwf = ${fmt(c.pwf)} psig`, showarrow: false, xanchor: 'left', yanchor: 'top', xshift: 6, font: { size: 11, color: T.front } });
    const xMax = Math.max(c.pwf * 1.25, P.pr * 0.6);
    Plotly.react(el('p-traverse'), data, layout(T, 'Pressure (psig)', 'Depth (ft)', {
      xaxis: { range: [0, xMax], side: 'top' }, yaxis: { range: [R.maxDepth, 0] }, shapes, annotations: ann, margin: { t: 44, b: 16 },
      legend: { orientation: 'v', x: 1, y: 1, xanchor: 'right', yanchor: 'top', bgcolor: alpha(T.bg, 0.85), bordercolor: T.line, borderwidth: 1, title: { text: 'Liquid rate', font: { size: 11 } } },
    }), CONFIG);
  }

  function partsFig(R) {
    const v = R.vlp, q = v.map((x) => x.q);
    const data = [
      { x: q, y: v.map((x) => x.pwf - R.P.pwh), name: 'Total pwf − pwh', mode: 'lines', line: { color: T.vlp, width: 3 }, hovertemplate: '%{y:.0f} psi<extra>total</extra>' },
      { x: q, y: v.map((x) => x.el), name: 'Hydrostatic (holdup)', mode: 'lines', line: { color: T.c1, width: 2.5 }, hovertemplate: '%{y:.0f} psi<extra>hydrostatic</extra>' },
      { x: q, y: v.map((x) => x.fr), name: 'Friction', mode: 'lines', line: { color: T.c2, width: 2.5 }, hovertemplate: '%{y:.0f} psi<extra>friction</extra>' },
    ];
    Plotly.react(el('p-parts'), data, layout(T, 'Liquid rate q (STB/d)', 'Pressure difference (psi)', { yaxis: { rangemode: 'tozero' } }), CONFIG);
  }

  function holdupFig(R) {
    const tr = R.real;
    const data = [
      { x: tr.st.map((s) => s.HL), y: tr.z, name: 'Liquid holdup HL', mode: 'lines', line: { color: T.c1, width: 2.5 }, customdata: tr.st.map((s) => s.pattern), hovertemplate: 'HL = %{x:.3f}<br>%{customdata}<br>depth %{y:.0f} ft<extra></extra>' },
      { x: tr.st.map((s) => s.lam), y: tr.z, name: 'No-slip fraction λL', mode: 'lines', line: { color: T.c3, width: 2, dash: 'dash' }, hovertemplate: 'λL = %{x:.3f}<extra></extra>' },
    ];
    const pats = [];
    tr.st.forEach((s, i) => { if (!pats.length || pats[pats.length - 1].p !== s.pattern) pats.push({ p: s.pattern, z: tr.z[i] }); });
    const ann = pats.map((q) => ({ x: 1, xref: 'paper', y: q.z, text: q.p, showarrow: false, xanchor: 'right', yanchor: 'top', font: { size: 10, color: T.muted } }));
    const shapes = pats.slice(1).map((q) => ({ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: q.z, y1: q.z, line: { color: T.line, width: 1, dash: 'dot' } }));
    Plotly.react(el('p-holdup'), data, layout(T, 'Volume fraction', 'Depth (ft)', { xaxis: { range: [0, 1.02] }, yaxis: { range: [R.w.depth, 0] }, annotations: ann, shapes }), CONFIG);
  }

  return {
    all(R, sens, baseline) { T = theme(); nodal(R, sens, baseline); dimless(R); traverseFig(R); partsFig(R); holdupFig(R); },
  };
}
