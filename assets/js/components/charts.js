/* Tiny dependency-free SVG charts. All data passed in is DEMONSTRATION data unless stated otherwise. */
import { esc } from '../core/util.js';
export function barChart({ labels, series, colors = ['#F27A1A', '#5C3A2A'], height = 220 }) {
  const w = 520, pad = { l: 30, r: 10, t: 10, b: 28 }, ih = height - pad.t - pad.b, iw = w - pad.l - pad.r;
  const max = Math.max(1, ...series.flatMap((s) => s.values)); const nice = Math.ceil(max / 4) * 4 || 4;
  const gw = iw / labels.length, bw = Math.min(22, (gw - 10) / series.length);
  let g = ''; for (let i = 0; i <= 4; i++) { const y = pad.t + ih - (ih * i) / 4; g += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y}" y2="${y}" class="gridline"/><text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" class="axis">${Math.round((nice * i) / 4)}</text>`; }
  const bars = labels.map((l, i) => series.map((s, j) => { const h = (s.values[i] / nice) * ih; const x = pad.l + gw * i + (gw - bw * series.length) / 2 + bw * j; return `<rect x="${x}" y="${pad.t + ih - h}" width="${bw - 3}" height="${h}" rx="4" fill="${colors[j]}"><title>${esc(s.name)} · ${esc(l)}: ${s.values[i]}</title></rect>`; }).join('') + `<text x="${pad.l + gw * i + gw / 2}" y="${height - 8}" text-anchor="middle" class="axis">${esc(l)}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${height}" class="chart" role="img" aria-label="Bar chart (demonstration data)">${g}${bars}</svg><div class="legend">${series.map((s, j) => `<span><i style="background:${colors[j]}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}
export function donut({ items, colors = ['#F27A1A', '#D63A1F', '#5C3A2A', '#E8B27A', '#23282D', '#A8896F'] }) {
  const total = items.reduce((a, b) => a + b.value, 0) || 1; let acc = 0; const r = 52, c = 2 * Math.PI * r;
  const arcs = items.map((it, i) => { const len = (it.value / total) * c; const el = `<circle r="${r}" cx="70" cy="70" fill="none" stroke="${colors[i % colors.length]}" stroke-width="22" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"><title>${esc(it.label)}: ${it.value}</title></circle>`; acc += len; return el; }).join('');
  return `<div class="donut"><svg viewBox="0 0 140 140" class="chart-donut" role="img" aria-label="Content by type">${arcs}<text x="70" y="68" text-anchor="middle" class="donut-n">${total}</text><text x="70" y="84" text-anchor="middle" class="axis">items</text></svg><ul class="legend legend-col">${items.map((it, i) => `<li><i style="background:${colors[i % colors.length]}"></i>${esc(it.label)} <b>${it.value}</b></li>`).join('')}</ul></div>`;
}
