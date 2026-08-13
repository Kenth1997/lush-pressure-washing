/* =========================================================
   Lightweight inline-SVG charts — no chart library.
   Palette + mark specs follow the dataviz skill's validated
   default (references/palette.md, marks-and-anatomy.md).
   Light-mode only (this app doesn't support dark mode).
   ========================================================= */

const VIZ = {
  surface: '#fcfcfb',
  ink: '#0b0b0b',
  inkSecondary: '#52514e',
  inkMuted: '#898781',
  grid: '#e1e0d9',
  axis: '#c3c2b7',
  // Categorical (validated order — see palette.md). Slot 1 stands in for brand blue.
  cat: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'],
  good: '#0ca30c',
  critical: '#d03b3b'
};

function vizFmtMoney(n) {
  const v = Number(n || 0);
  if (Math.abs(v) >= 1000) return '$' + (v / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return '$' + Math.round(v);
}

// ---------- Shared hover tooltip (delegated, one instance for the whole app) ----------
(function initVizTooltip() {
  document.addEventListener('DOMContentLoaded', () => {
    const tip = document.createElement('div');
    tip.id = 'viz-tooltip';
    tip.style.cssText = 'position:fixed;pointer-events:none;background:#0b0b0b;color:#fff;font-size:12px;padding:6px 9px;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,0.18);opacity:0;transition:opacity .1s;z-index:2000;white-space:nowrap;';
    document.body.appendChild(tip);
    document.addEventListener('mousemove', e => {
      const mark = e.target.closest('[data-tip]');
      if (!mark) { tip.style.opacity = '0'; return; }
      tip.textContent = mark.getAttribute('data-tip');
      tip.style.left = (e.clientX + 14) + 'px';
      tip.style.top = (e.clientY + 14) + 'px';
      tip.style.opacity = '1';
    });
  });
})();

function vizEmpty(title) {
  return `<div class="chart-card"><h3>${escapeHTML(title)}</h3><div class="chart-empty">Not enough data yet.</div></div>`;
}

// ---------- Single-series bar chart (one hue — magnitude, not identity) ----------
function barChart(title, data, opts) {
  opts = opts || {};
  data = data.filter(d => d.value != null);
  if (!data.length) return vizEmpty(title);
  const w = opts.width || 520, h = opts.height || 220;
  const padL = 8, padR = 8, padT = 28, padB = 34;
  const max = Math.max(...data.map(d => d.value), 1);
  const n = data.length;
  const bandW = (w - padL - padR) / n;
  const barW = Math.min(24, bandW * 0.55);
  const color = opts.color || VIZ.cat[0];
  const fmtVal = opts.fmt || vizFmtMoney;

  let bars = '';
  data.forEach((d, i) => {
    const cx = padL + bandW * i + bandW / 2;
    const barH = Math.max(2, (d.value / max) * (h - padT - padB));
    const y = h - padB - barH;
    bars += `<rect data-tip="${escapeAttr(d.label)}: ${escapeAttr(fmtVal(d.value))}" x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" rx="4" fill="${color}" />`;
    bars += `<text x="${cx.toFixed(1)}" y="${h - padB + 16}" text-anchor="middle" font-size="10.5" fill="${VIZ.inkSecondary}">${escapeHTML(truncateLabel(d.label, 10))}</text>`;
    if (n <= 8) bars += `<text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="${VIZ.ink}" font-weight="600">${escapeHTML(fmtVal(d.value))}</text>`;
  });
  const baseline = `<line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="${VIZ.axis}" stroke-width="1"/>`;

  return `<div class="chart-card"><h3>${escapeHTML(title)}</h3>
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">${baseline}${bars}</svg>
  </div>`;
}

// ---------- Multi-series line chart (shared $ axis — one axis rule) ----------
function lineChart(title, series, opts) {
  opts = opts || {};
  series = series.filter(s => s.points && s.points.length);
  if (!series.length || !series[0].points.length) return vizEmpty(title);
  const w = opts.width || 520, h = opts.height || 220;
  const padL = 8, padR = 44, padT = 16, padB = 26;
  const points0 = series[0].points;
  const n = points0.length;
  const allVals = series.flatMap(s => s.points.map(p => p.y));
  const max = Math.max(...allVals, 1);
  const min = Math.min(0, ...allVals);
  const xAt = i => padL + (n === 1 ? 0 : (i / (n - 1)) * (w - padL - padR));
  const yAt = v => h - padB - ((v - min) / (max - min || 1)) * (h - padT - padB);
  const fmtVal = opts.fmt || vizFmtMoney;

  let out = `<line x1="${padL}" y1="${yAt(0).toFixed(1)}" x2="${w - padR}" y2="${yAt(0).toFixed(1)}" stroke="${VIZ.grid}" stroke-width="1"/>`;
  series.forEach((s, si) => {
    const color = s.color || VIZ.cat[si % VIZ.cat.length];
    const pts = s.points.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.y).toFixed(1)}`).join(' ');
    out += `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    s.points.forEach((p, i) => {
      out += `<circle data-tip="${escapeAttr(s.name ? s.name + ' — ' : '')}${escapeAttr(p.label || '')}: ${escapeAttr(fmtVal(p.y))}" cx="${xAt(i).toFixed(1)}" cy="${yAt(p.y).toFixed(1)}" r="4" fill="${color}" stroke="${VIZ.surface}" stroke-width="2"/>`;
    });
    // end label
    const last = s.points[s.points.length - 1];
    out += `<text x="${(xAt(n - 1) + 8).toFixed(1)}" y="${(yAt(last.y) + 3.5).toFixed(1)}" font-size="10.5" fill="${VIZ.ink}" font-weight="600">${escapeHTML(fmtVal(last.y))}</text>`;
  });
  // x labels: first, middle, last only — anchored so none overflow the viewBox edges
  [[0, 'start'], [Math.floor((n - 1) / 2), 'middle'], [n - 1, 'end']].forEach(([i, anchor]) => {
    if (i < 0 || i >= n) return;
    out += `<text x="${xAt(i).toFixed(1)}" y="${h - 6}" text-anchor="${anchor}" font-size="10" fill="${VIZ.inkMuted}">${escapeHTML(points0[i].label || '')}</text>`;
  });

  const legend = series.length > 1
    ? `<div class="chart-legend">${series.map((s, i) => `<span class="item"><span class="swatch" style="background:${s.color || VIZ.cat[i % VIZ.cat.length]}"></span>${escapeHTML(s.name)}</span>`).join('')}</div>`
    : '';

  return `<div class="chart-card"><h3>${escapeHTML(title)}</h3>
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">${out}</svg>
    ${legend}
  </div>`;
}

// ---------- Donut chart (categorical identity — few slots only) ----------
function donutChart(title, data, opts) {
  opts = opts || {};
  data = data.filter(d => d.value > 0);
  const total = data.reduce((a, d) => a + d.value, 0);
  if (!data.length || !total) return vizEmpty(title);
  const size = opts.size || 180, r = size / 2 - 10, cx = size / 2, cy = size / 2, stroke = 26;
  const fmtVal = opts.fmt || (v => String(v));

  let angle = -90;
  const circumference = 2 * Math.PI * r;
  let arcs = '';
  data.forEach((d, i) => {
    const frac = d.value / total;
    const dash = frac * circumference;
    const color = VIZ.cat[i % VIZ.cat.length];
    arcs += `<circle data-tip="${escapeAttr(d.label)}: ${escapeAttr(fmtVal(d.value))} (${(frac * 100).toFixed(0)}%)" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
      stroke-dasharray="${dash.toFixed(1)} ${(circumference - dash).toFixed(1)}"
      transform="rotate(${angle.toFixed(2)} ${cx} ${cy})" />`;
    angle += frac * 360;
  });

  const legend = `<div class="chart-legend">${data.map((d, i) => `<span class="item"><span class="swatch" style="background:${VIZ.cat[i % VIZ.cat.length]}"></span>${escapeHTML(d.label)} · ${((d.value / total) * 100).toFixed(0)}%</span>`).join('')}</div>`;

  return `<div class="chart-card"><h3>${escapeHTML(title)}</h3>
    <svg viewBox="0 0 ${size} ${size}" style="width:${size}px;max-width:100%;height:auto;display:block;margin:0 auto;">${arcs}</svg>
    ${legend}
  </div>`;
}

function truncateLabel(s, max) {
  s = String(s || '');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
