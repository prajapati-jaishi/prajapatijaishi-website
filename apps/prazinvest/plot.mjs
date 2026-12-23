// Small SVG time chart: lines, candles or columns on one axis, with a crosshair and tooltip.
const NS = 'http://www.w3.org/2000/svg';
const watchers = new WeakMap();
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
export {day as formatDay};

function ticks(lo, hi, n) {
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw), out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v);
  return out;
}

// opts: {label, height, dates, lines:[{name,color,values,dash,area}], candles, columns:{values,colors}, format, range, guides, tip(i)}
export function plot(box, opts) {
  const draw = () => {
    const width = box.clientWidth; if (!width) return;
    const {dates, lines = [], candles, columns, format = String, guides = []} = opts, height = opts.height || 220;
    const all = [...lines.flatMap(l => l.values), ...(candles || []).flatMap(c => [c.high, c.low]), ...(columns ? [0, ...columns.values] : []), ...(opts.range || [])].filter(v => v != null);
    box.replaceChildren(); if (!all.length) return;
    let lo = Math.min(...all), hi = Math.max(...all);
    if (!opts.range) { const pad = (hi - lo || Math.abs(hi) || 1) * .06; if (!columns || lo < 0) lo -= pad; hi += pad; }
    const marks = opts.range ? guides : ticks(lo, hi, height < 120 ? 2 : 4), right = 12 + 7 * Math.max(...marks.map(v => format(v).length), 3), top = 8, bottom = opts.hideDates ? 6 : 24, inner = width - right - 4;
    const band = inner / dates.length, x = i => 4 + band * (i + .5), y = v => top + (height - top - bottom) * (hi - v) / (hi - lo);
    const svg = document.createElementNS(NS, 'svg');
    const add = (tag, attrs, parent = svg) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };
    svg.setAttribute('width', width); svg.setAttribute('height', height); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', opts.label);
    for (const v of marks) {
      add('line', {x1: 4, x2: 4 + inner, y1: y(v), y2: y(v), class: v === 0 && opts.zero ? 'axis' : 'grid'});
      add('text', {x: 10 + inner, y: y(v) + 4}).textContent = format(v);
    }
    if (!opts.hideDates) for (const [i, anchor] of [[0, 'start'], [dates.length >> 1, 'middle'], [dates.length - 1, 'end']]) add('text', {x: anchor === 'start' ? 4 : anchor === 'end' ? 4 + inner : x(i), y: height - 6, 'text-anchor': anchor}).textContent = day(dates[i]);
    const w = Math.max(1, Math.min(18, band * .7));
    if (columns) columns.values.forEach((v, i) => { if (v != null) add('rect', {x: x(i) - w / 2, width: w, y: Math.min(y(v), y(0)), height: Math.max(.5, Math.abs(y(v) - y(0))), fill: columns.colors[i], opacity: .75}); });
    if (candles) candles.forEach((c, i) => {
      const color = c.close >= c.open ? 'var(--up)' : 'var(--down)';
      add('line', {x1: x(i), x2: x(i), y1: y(c.high), y2: y(c.low), stroke: color});
      add('rect', {x: x(i) - w / 2, width: w, y: Math.min(y(c.open), y(c.close)), height: Math.max(1, Math.abs(y(c.open) - y(c.close))), fill: color});
    });
    for (const l of lines) {
      let d = '', pen = false, first = null, end = 0;
      l.values.forEach((v, i) => { if (v == null) { pen = false; return; } first ??= i; end = i; d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
      if (first === null) continue;
      if (l.area) add('path', {d: d + 'L' + x(end) + ' ' + (height - bottom) + 'L' + x(first) + ' ' + (height - bottom) + 'Z', fill: l.color, opacity: .12});
      add('path', {d, fill: 'none', stroke: l.color, 'stroke-width': l.thin ? 1.25 : 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(l.dash ? {'stroke-dasharray': '4 4'} : {})});
    }
    const hair = add('line', {y1: top, y2: height - bottom, class: 'hair', visibility: 'hidden'}), dots = lines.filter(l => !l.thin).map(l => [l, add('circle', {r: 4, fill: l.color, class: 'dot-ring', visibility: 'hidden'})]);
    const tip = document.createElement('div'); tip.className = 'plot-tip'; tip.hidden = true;
    const show = i => {
      hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i)); hair.setAttribute('visibility', 'visible');
      for (const [l, c] of dots) { const v = l.values[i]; c.setAttribute('visibility', v == null ? 'hidden' : 'visible'); if (v != null) { c.setAttribute('cx', x(i)); c.setAttribute('cy', y(v)); } }
      const title = document.createElement('b'); title.textContent = day(dates[i]); tip.replaceChildren(title);
      for (const [name, value, color] of opts.tip(i)) {
        const r = document.createElement('div'), k = document.createElement('i'), v = document.createElement('strong'); k.style.background = color || 'transparent'; v.textContent = value; r.append(k, name + ' ', v); tip.append(r);
      }
      tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(width - tw, x(i) + (x(i) > width / 2 ? -tw - 12 : 12))) + 'px';
    };
    const hide = () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); for (const [, c] of dots) c.setAttribute('visibility', 'hidden'); };
    let at = dates.length - 1;
    svg.addEventListener('pointermove', e => show(at = Math.max(0, Math.min(dates.length - 1, Math.floor((e.clientX - svg.getBoundingClientRect().left - 4) / band)))));
    svg.addEventListener('pointerdown', e => show(at = Math.max(0, Math.min(dates.length - 1, Math.floor((e.clientX - svg.getBoundingClientRect().left - 4) / band)))));
    svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide); svg.setAttribute('tabindex', '0');
    svg.addEventListener('keydown', e => { const step = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (step) { e.preventDefault(); show(at = Math.max(0, Math.min(dates.length - 1, at + step))); } });
    box.append(svg, tip);
  };
  watchers.get(box)?.disconnect();
  let seen = 0; const ro = new ResizeObserver(() => { if (box.clientWidth !== seen) { seen = box.clientWidth; draw(); } }); ro.observe(box); watchers.set(box, ro);
  seen = box.clientWidth; draw();
}
export function clearPlot(box) { watchers.get(box)?.disconnect(); box.replaceChildren(); }
