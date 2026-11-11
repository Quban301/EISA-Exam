'use strict';
/* Tiny diagram engine: UML, flowcharts and models are described as data and rendered to SVG.
   spec = { w, h, nodes:[{id,type,x,y,w,h,text,attrs,ops,hot,blank,...}], edges:[{from,to,kind,label,via,m1,m2,hot}] } */
const Diagram = (() => {
  const T = (x, y, s, cls = 'dg-t', anchor = 'middle', extra = '') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}" ${extra}>${esc(s)}</text>`;
  const lines = (x, y, arr, lh = 16, cls, anchor) => arr.map((s, i) => T(x, y + i * lh, s, cls, anchor)).join('');

  function sizeOf(n) {
    if (n.type === 'class') {
      const a = (n.attrs || []).length, o = (n.ops || []).length;
      n.h = n.h || (n.stereo ? 44 : 30) + Math.max(a, 1) * 17 + 8 + (n.noops ? 0 : Math.max(o, 1) * 17 + 8);
      n.w = n.w || 150;
    }
    if (n.type === 'actor') { n.w = n.w || 50; n.h = n.h || 78; }
    if (n.type === 'start' || n.type === 'end' || n.type === 'flowend') { n.w = n.h = n.w || 22; }
    n.w = n.w || 120; n.h = n.h || 44;
    return n;
  }

  function anchor(n, tx, ty) {
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2, dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return [cx, cy];
    if (['usecase', 'start', 'end', 'flowend', 'ball'].includes(n.type)) {
      const a = n.w / 2, b = n.h / 2, k = 1 / Math.sqrt((dx * dx) / (a * a) + (dy * dy) / (b * b));
      return [cx + dx * k, cy + dy * k];
    }
    if (n.type === 'decision') { const k = 1 / (Math.abs(dx) / (n.w / 2) + Math.abs(dy) / (n.h / 2)); return [cx + dx * k, cy + dy * k]; }
    const k = Math.min(Math.abs(dx) > 0 ? (n.w / 2) / Math.abs(dx) : 1e9, Math.abs(dy) > 0 ? (n.h / 2) / Math.abs(dy) : 1e9);
    return [cx + dx * k, cy + dy * k];
  }

  const KIND = {
    assoc: {}, nav: { end: 'open' }, dep: { dash: 1, end: 'open' }, gen: { end: 'tri' }, real: { dash: 1, end: 'tri' },
    agg: { start: 'dia' }, comp: { start: 'diaf' }, flow: { end: 'fill' }, msg: { end: 'fill' }, async: { end: 'open' },
    ret: { dash: 1, end: 'open' }, incl: { dash: 1, end: 'open', label: '«include»' }, ext: { dash: 1, end: 'open', label: '«extend»' },
    line: {}, dash: { dash: 1 }, link: {},
  };

  function node(n) {
    sizeOf(n);
    const { x, y, w, h } = n, cx = x + w / 2, cy = y + h / 2;
    const label = n.blank ? '?' : n.text;
    let s = '';
    const fillCls = n.fill ? `style="fill:${n.fill}"` : '';
    switch (n.type) {
      case 'class': {
        const a = n.attrs || [], o = n.ops || [];
        let top = y + (n.stereo ? 44 : 30);
        s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${fillCls}/>`;
        if (n.stereo) s += T(cx, y + 15, '«' + n.stereo + '»', 'dg-m');
        s += T(cx, y + (n.stereo ? 33 : 20), label, 'dg-t', 'middle', `font-weight="700" ${n.abstract ? 'font-style="italic"' : ''}`);
        s += `<line class="dg-s" x1="${x}" x2="${x + w}" y1="${top}" y2="${top}"/>`;
        s += lines(x + 8, top + 15, a, 17, 'dg-t', 'start');
        if (!n.noops) {
          const sep = top + Math.max(a.length, 1) * 17 + 8;
          s += `<line class="dg-s" x1="${x}" x2="${x + w}" y1="${sep}" y2="${sep}"/>` + lines(x + 8, sep + 15, o, 17, 'dg-t', 'start');
        }
        break;
      }
      case 'object': s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${h}"/>` + T(cx, cy + 4, label, 'dg-t', 'middle', 'text-decoration="underline" font-weight="700"') + (n.attrs ? lines(x + 8, y + 36, n.attrs, 16, 'dg-m', 'start') : ''); break;
      case 'box': s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${h}" rx="${n.r || 4}" ${fillCls}/>` + (n.lines ? lines(cx, cy - (n.lines.length - 1) * 8 + 4, n.lines) : T(cx, cy + 4, label)); break;
      case 'action': s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2.4}" ${fillCls}/>` + T(cx, cy + 4, label); break;
      case 'state': s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${fillCls}/>` + (n.sub ? T(cx, y + 17, label, 'dg-t', 'middle', 'font-weight="700"') + `<line class="dg-s" x1="${x}" x2="${x + w}" y1="${y + 24}" y2="${y + 24}"/>` + lines(cx, y + 40, n.sub, 15, 'dg-m') : T(cx, cy + 4, label)); break;
      case 'usecase': s += `<ellipse class="dg-f" cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" ${fillCls}/>` + (n.lines ? lines(cx, cy - (n.lines.length - 1) * 7 + 4, n.lines, 14) : T(cx, cy + 4, label)); break;
      case 'actor': s += `<g class="dg-s"><circle cx="${cx}" cy="${y + 9}" r="8"/><line x1="${cx}" y1="${y + 17}" x2="${cx}" y2="${y + 44}"/><line x1="${cx - 15}" y1="${y + 26}" x2="${cx + 15}" y2="${y + 26}"/><line x1="${cx}" y1="${y + 44}" x2="${cx - 13}" y2="${y + 62}"/><line x1="${cx}" y1="${y + 44}" x2="${cx + 13}" y2="${y + 62}"/></g>` + T(cx, y + 76, label); break;
      case 'start': s += `<circle cx="${cx}" cy="${cy}" r="${w / 2}" fill="var(--text)"/>`; break;
      case 'end': s += `<circle class="dg-s" cx="${cx}" cy="${cy}" r="${w / 2}" style="stroke-width:2"/><circle cx="${cx}" cy="${cy}" r="${w / 2 - 5}" fill="var(--text)"/>`; break;
      case 'flowend': s += `<circle class="dg-s" cx="${cx}" cy="${cy}" r="${w / 2}"/><path class="dg-s" d="M${cx - 6},${cy - 6}L${cx + 6},${cy + 6}M${cx + 6},${cy - 6}L${cx - 6},${cy + 6}"/>`; break;
      case 'decision': s += `<polygon class="dg-f" points="${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}" ${fillCls}/>` + T(cx, cy + 4, label, 'dg-t'); break;
      case 'bar': s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="var(--text)"/>`; break;
      case 'lifeline': {
        const len = n.len || 200;
        s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${n.h || 32}" ${fillCls}/>` + T(cx, y + 20, label, 'dg-t', 'middle', n.under ? 'text-decoration="underline"' : '');
        s += `<line class="dg-s" x1="${cx}" x2="${cx}" y1="${y + (n.h || 32)}" y2="${y + (n.h || 32) + len}" stroke-dasharray="5 4"/>`;
        (n.acts || []).forEach(([a, b]) => { s += `<rect class="dg-f" x="${cx - 6}" y="${a}" width="12" height="${b - a}"/>`; });
        if (n.destroy) { const yy = y + (n.h || 32) + len; s += `<path class="dg-s" d="M${cx - 8},${yy - 8}L${cx + 8},${yy + 8}M${cx + 8},${yy - 8}L${cx - 8},${yy + 8}" style="stroke:var(--pink)"/>`; }
        break;
      }
      case 'component': s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${h}" ${fillCls}/><rect class="dg-f" x="${x - 8}" y="${y + 8}" width="16" height="8"/><rect class="dg-f" x="${x - 8}" y="${y + 22}" width="16" height="8"/>` + (n.stereo ? T(cx + 6, cy - 4, '«' + n.stereo + '»', 'dg-m') + T(cx + 6, cy + 14, label) : T(cx + 6, cy + 4, label)); break;
      case 'package': s += `<path class="dg-f" d="M${x},${y + 18}V${y}H${x + 54}V${y + 18}"/><rect class="dg-f" x="${x}" y="${y + 18}" width="${w}" height="${h - 18}" ${fillCls}/>` + (n.items ? T(cx, y + 18 + 17, label, 'dg-t', 'middle', 'font-weight="700"') + lines(cx, y + 54, n.items, 15, 'dg-m') : T(cx, y + 18 + (h - 18) / 2 + 4, label)); break;
      case 'node3d': s += `<polygon class="dg-f" points="${x},${y + 14} ${x + 14},${y} ${x + w},${y} ${x + w},${y + h - 14} ${x + w - 14},${y + h} ${x},${y + h}" ${fillCls}/><polyline class="dg-s" points="${x},${y + 14} ${x + w - 14},${y + 14} ${x + w - 14},${y + h}"/><line class="dg-s" x1="${x + w - 14}" y1="${y + 14}" x2="${x + w}" y2="${y}"/>` + (n.stereo ? T(cx - 6, cy + 2, '«' + n.stereo + '»', 'dg-m') : '') + T(cx - 6, cy + (n.stereo ? 20 : 8), label, 'dg-t', 'middle', 'font-weight="700"'); break;
      case 'artifact': s += `<path class="dg-f" d="M${x},${y}H${x + w - 14}L${x + w},${y + 14}V${y + h}H${x}Z"/><path class="dg-s" d="M${x + w - 14},${y}V${y + 14}H${x + w}"/>` + T(cx, cy - 2, '«artifact»', 'dg-m') + T(cx, cy + 14, label); break;
      case 'boundary': s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="none" stroke="var(--purple2)" stroke-width="1.6" stroke-dasharray="7 5"/>` + T(x + 12, y + 18, label, 'dg-m', 'start', 'font-weight="700"'); break;
      case 'lane': s += `<rect class="dg-s" x="${x}" y="${y}" width="${w}" height="${h}" style="stroke-width:1.2"/><rect class="dg-f" x="${x}" y="${y}" width="26" height="${h}"/>` + `<text class="dg-t" transform="translate(${x + 17},${cy}) rotate(-90)" text-anchor="middle" font-weight="700">${esc(label)}</text>`; break;
      case 'note': s += `<path class="dg-f" d="M${x},${y}H${x + w - 12}L${x + w},${y + 12}V${y + h}H${x}Z" style="fill:#ffc46b22;stroke:var(--warn)"/>` + (n.lines ? lines(x + 8, y + 17, n.lines, 15, 'dg-t', 'start') : T(x + 8, y + 17, label, 'dg-t', 'start')); break;
      case 'ball': s += `<circle class="dg-f" cx="${cx}" cy="${cy}" r="${w / 2}"/>` + T(cx, y + h + 14, label, 'dg-m'); break;
      case 'socket': s += `<path class="dg-s" d="M${cx + 4},${y}A${w / 2 + 3},${h / 2 + 3} 0 0 0 ${cx + 4},${y + h}"/>` + T(cx, y + h + 14, label, 'dg-m'); break;
      case 'text': s += lines(x, y, n.lines || [label], 15, n.cls || 'dg-t', n.anchor || 'start'); break;
      case 'pill': s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" style="fill:${n.fill || 'var(--purple)'}"/>` + T(cx, cy + 4, label, 'dg-t', 'middle', 'fill="#fff" font-weight="700"'); break;
      default: s += `<rect class="dg-f" x="${x}" y="${y}" width="${w}" height="${h}" ${fillCls}/>` + T(cx, cy + 4, label);
    }
    if (n.hot) s += `<g class="hot"><circle cx="${x - 2}" cy="${y - 2}" r="12"/><text x="${x - 2}" y="${y + 2}" text-anchor="middle">${n.hot}</text></g>`;
    return s;
  }

  function render(spec) {
    const nodes = spec.nodes || [], map = {};
    nodes.forEach(n => { sizeOf(n); map[n.id] = n; });
    let body = '', edgesSvg = '';
    (spec.edges || []).forEach(e => {
      const a = map[e.from], b = map[e.to]; if (!a || !b) return;
      const k = KIND[e.kind || 'assoc'] || {};
      const via = e.via || [];
      const aC = via.length ? via[0] : [b.x + b.w / 2, b.y + b.h / 2];
      const bC = via.length ? via[via.length - 1] : [a.x + a.w / 2, a.y + a.h / 2];
      const p0 = e.fx != null ? [e.fx, e.fy] : (a.type === 'lifeline' ? [a.x + a.w / 2, e.y] : anchor(a, aC[0], aC[1]));
      const p1 = e.tx != null ? [e.tx, e.ty] : (b.type === 'lifeline' ? [b.x + b.w / 2, e.y] : anchor(b, bC[0], bC[1]));
      if (e.y != null && (a.type === 'lifeline' || b.type === 'lifeline')) { p0[1] = e.y; p1[1] = e.y2 != null ? e.y2 : e.y; }
      const pts = [p0, ...via, p1];
      const d = 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
      const style = (k.dash || e.dashed ? 'stroke-dasharray="6 4"' : '') + (e.color ? ` style="stroke:${e.color}"` : '');
      const ms = k.start ? `marker-start="url(#m-${k.start})"` : '', me = k.end ? `marker-end="url(#m-${k.end})"` : '';
      edgesSvg += `<path class="dg-s" d="${d}" ${style} ${ms} ${me}/>`;
      const mid = pts.length > 2 ? pts[Math.floor(pts.length / 2)] : [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      const lab = e.label != null ? e.label : k.label;
      if (e.blankLabel) edgesSvg += T(mid[0], mid[1] - 6, '?', 'dg-t', 'middle', 'font-weight="800"');
      else if (lab) edgesSvg += T(e.lx != null ? e.lx : mid[0], e.ly != null ? e.ly : mid[1] - 6, lab, 'dg-m');
      if (e.m1) edgesSvg += T(p0[0] + (p1[0] > p0[0] ? 12 : -12), p0[1] - 6, e.m1, 'dg-m');
      if (e.m2) edgesSvg += T(p1[0] + (p0[0] > p1[0] ? 12 : -12), p1[1] - 6, e.m2, 'dg-m');
      if (e.hot) edgesSvg += `<g class="hot"><circle cx="${mid[0]}" cy="${mid[1]}" r="12"/><text x="${mid[0]}" y="${mid[1] + 4}" text-anchor="middle">${e.hot}</text></g>`;
    });
    nodes.forEach(n => { body += node(n); });
    const W = spec.w || 700, H = spec.h || 320;
    const defs = `<defs>
      <marker id="m-open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1,1L9,5L1,9" fill="none" stroke="var(--purple2)" stroke-width="1.6"/></marker>
      <marker id="m-fill" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1,1L9,5L1,9Z" fill="var(--purple2)" stroke="var(--purple2)"/></marker>
      <marker id="m-tri" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" orient="auto"><path d="M1,1L11,6L1,11Z" fill="var(--code-bg)" stroke="var(--purple2)" stroke-width="1.6"/></marker>
      <marker id="m-dia" viewBox="0 0 14 10" refX="1" refY="5" markerWidth="14" markerHeight="10" orient="auto-start-reverse"><path d="M1,5L7,1L13,5L7,9Z" fill="var(--code-bg)" stroke="var(--purple2)" stroke-width="1.5"/></marker>
      <marker id="m-diaf" viewBox="0 0 14 10" refX="1" refY="5" markerWidth="14" markerHeight="10" orient="auto-start-reverse"><path d="M1,5L7,1L13,5L7,9Z" fill="var(--purple2)" stroke="var(--purple2)" stroke-width="1.5"/></marker></defs>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" role="img" aria-label="${esc(spec.title || 'diagram')}">${defs}${body}${edgesSvg}</svg>`;
  }

  function el(spec) { const d = h('div.diagram'); d.innerHTML = render(spec); return d; }
  return { render, el };
})();
