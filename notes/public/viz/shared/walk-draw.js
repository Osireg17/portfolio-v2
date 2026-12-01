/* SVG drawing helpers for walkthrough stages (used with walk.js). Persistent elements are created once;
   each frame only changes their state, so Motion/CSS can animate between frames. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  function mk(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function cv(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  var D = { mk: mk, instant: false };

  D.svg = function (host, label) {
    var s = mk('svg', { 'class': 'wsvg', role: 'img', 'aria-label': label || 'Diagram' });
    host.appendChild(s);
    return s;
  };
  D.reset = function (svg, w, h) {
    svg.textContent = '';
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var defs = mk('defs', {}, svg), m = mk('marker', { id: 'ah', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 3, markerHeight: 3, orient: 'auto' }, defs);
    mk('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill:var(--w-arrow)' }, m);
    var m2 = mk('marker', { id: 'ah2', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto' }, defs);
    mk('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill:var(--w-arrow)' }, m2);
  };
  D.text = function (svg, x, y, str, cls, anchor) {
    var t = mk('text', { x: x, y: y }, svg);
    if (cls) t.setAttribute('class', cls);
    if (anchor) t.setAttribute('text-anchor', anchor);
    t.textContent = str == null ? '' : str;
    return t;
  };

  var STATE = {
    base: { fill: '--w-cell', text: '', op: 1 }, on: { fill: '--w-on', text: '--w-on-text', op: 1 },
    found: { fill: '--w-found', text: '#fff', op: 1 }, win: { fill: '--w-win', text: '', op: 1 },
    bad: { fill: '--bad', text: '#fff', op: 1 }, dim: { fill: '--w-cell', text: '', op: 0.28 }, gone: { fill: '--w-cell', text: '', op: 0 }
  };
  D.STATE = STATE;
  D.setCell = function (c, state, text) {
    var st = STATE[state || 'base'];
    window.Walk.anim(c.rect, { fill: cv(st.fill) || st.fill }, null, D.instant);
    window.Walk.anim(c.g, { opacity: st.op }, null, D.instant);
    c.text.style.fill = st.text ? (st.text.charAt(0) === '-' ? cv(st.text) : st.text) : '';
    if (text != null) c.text.textContent = text;
  };
  /** A row of value cells. o: {vals, y, cw, gap, h, W, idx (show index numbers)} */
  D.row = function (svg, o) {
    var n = o.vals.length, cw = o.cw || 62, gap = o.gap == null ? 6 : o.gap, h = o.h || 64;
    var x0 = o.x0 != null ? o.x0 : (o.W - (n * (cw + gap) - gap)) / 2;
    var cells = o.vals.map(function (v, i) {
      var g = mk('g', { 'class': 'cell' }, svg);
      var r = mk('rect', { x: x0 + i * (cw + gap), y: o.y, width: cw, height: h, rx: 4 }, g);
      r.style.fill = 'var(--w-cell)';
      var t = mk('text', { x: x0 + i * (cw + gap) + cw / 2, y: o.y + h / 2 + 1 }, g); t.textContent = v;
      if (o.idx) { var ix = mk('text', { x: x0 + i * (cw + gap) + cw / 2, y: o.y + h + 16, 'class': 'ix' }, g); ix.textContent = i; }
      return { g: g, rect: r, text: t };
    });
    return {
      n: n, y: o.y, h: h, cw: cw, x0: x0,
      cx: function (i) { return x0 + i * (cw + gap) + cw / 2; },
      left: function (i) { return x0 + i * (cw + gap); },
      right: function (i) { return x0 + i * (cw + gap) + cw; },
      set: function (i, state, text) {
        var c = cells[i]; if (!c) return;
        var st = STATE[state || 'base'];
        window.Walk.anim(c.rect, { fill: cv(st.fill) || st.fill }, null, D.instant);
        window.Walk.anim(c.g, { opacity: st.op }, null, D.instant);
        c.text.style.fill = st.text ? (st.text.charAt(0) === '-' ? cv(st.text) : st.text) : '';
        if (text != null) c.text.textContent = text;
      },
      cell: function (i) { return cells[i]; }
    };
  };

  /** A labelled arrow above/below a cell. */
  D.ptr = function (svg, o) {
    var g = mk('g', { 'class': 'ptr' }, svg), up = o.dir !== 'up';
    var y = o.y, len = o.len || 36;
    mk('text', { x: 0, y: up ? y : y + len + 24 }, g).textContent = o.label || '';
    mk('line', up ? { x1: 0, y1: y + 10, x2: 0, y2: y + 10 + len, 'marker-end': 'url(#ah)' } : { x1: 0, y1: y + len + 4, x2: 0, y2: y + 10, 'marker-end': 'url(#ah)' }, g);
    g.style.opacity = 0;
    return {
      g: g,
      at: function (x, dx) {
        if (x == null) { g.style.opacity = 0; return; }
        if (D.instant) g.style.transition = 'none';
        g.style.transform = 'translate(' + (x + (dx || 0)) + 'px,0)'; g.style.opacity = 1;
        if (D.instant) { void g.getBoundingClientRect(); g.style.transition = ''; }
      },
      label: function (t) { g.firstChild.textContent = t; }
    };
  };

  /** Dashed outline around a span of cells (sliding window). */
  D.win = function (svg, o) {
    var g = mk('g', { 'class': 'win' }, svg), r = mk('rect', { x: 0, y: o.y, width: 10, height: o.h, rx: 8 }, g);
    g.style.opacity = 0;
    return {
      at: function (x1, x2) {
        if (x1 == null) { g.style.opacity = 0; return; }
        if (D.instant) r.style.transition = 'none';
        r.setAttribute('x', x1 - 6); r.setAttribute('width', x2 - x1 + 12); g.style.opacity = 1;
        if (D.instant) { void r.getBoundingClientRect(); r.style.transition = ''; }
      }
    };
  };

  /** A bracket under two x positions with a label (the sum / value being checked). */
  D.brk = function (svg, y) {
    var g = mk('g', { 'class': 'brk' }, svg);
    mk('path', {}, g); mk('circle', { r: 5 }, g); mk('circle', { r: 5 }, g); mk('text', { y: y + 44 }, g);
    g.style.opacity = 0;
    return {
      set: function (x1, x2, label, cls) {
        if (x1 == null) { window.Walk.anim(g, { opacity: 0 }, { duration: 0.15 }, D.instant); return; }
        var k = g.children;
        k[0].setAttribute('d', 'M' + x1 + ',' + y + ' V' + (y + 22) + ' H' + x2 + ' V' + y);
        k[1].setAttribute('cx', x1); k[1].setAttribute('cy', y); k[2].setAttribute('cx', x2); k[2].setAttribute('cy', y);
        k[3].setAttribute('x', (x1 + x2) / 2); k[3].textContent = label;
        g.setAttribute('class', 'brk' + (cls ? ' ' + cls : ''));
        window.Walk.anim(g, { opacity: 1 }, null, D.instant);
      }
    };
  };

  /** A list of boxes (stack / queue / map entries). dir 'v' stacks upward from y, 'h' runs left to right from x. */
  D.boxes = function (svg, o) {
    var g = mk('g', {}, svg), w = o.w || 56, h = o.h || 40, gap = o.gap == null ? 8 : o.gap, prev = 0;
    if (o.title) { var tg = mk('g', { 'class': 'ttl' }, svg); D.text(tg, o.x, o.titleY != null ? o.titleY : o.y - (o.dir === 'v' ? 0 : 14), o.title, '', o.anchor || 'start'); }
    return {
      set: function (items) {
        g.textContent = '';
        items.forEach(function (it, i) {
          var b = mk('g', { 'class': 'box' + (it.cls ? ' ' + it.cls : '') }, g);
          var bw = it.w || w;
          var x = o.dir === 'v' ? o.x : o.x + i * (w + gap), y = o.dir === 'v' ? o.y - (i + 1) * (h + gap) + gap : o.y;
          mk('rect', { x: x, y: y, width: bw, height: h, rx: 6 }, b);
          var t = mk('text', { x: x + bw / 2, y: y + h / 2 + 1 }, b); t.textContent = it.t;
          if (!D.instant && (it.isNew || i >= prev)) window.Walk.anim(b, { opacity: [0, 1] }, { duration: 0.3 });
        });
        if (!items.length && o.empty) { var e = D.text(g, o.x, o.dir === 'v' ? o.y - 12 : o.y + h / 2 + 5, o.empty, 'm', 'start'); void e; }
        prev = items.length;
      }
    };
  };

  /** A linked list: slots are {t, kind:'node'|'null'}. Arrows are redrawn each frame with draw(links). */
  D.linked = function (svg, o) {
    var slots = o.slots, cw = o.cw || 56, gap = o.gap || 48, h = o.h || 52, n = slots.length;
    var x0 = (o.W - (n * cw + (n - 1) * gap)) / 2, y = o.y, els = [];
    function cx(k) { return x0 + k * (cw + gap) + cw / 2; }
    slots.forEach(function (s, k) {
      var g = mk('g', { 'class': 'cell' }, svg), isNull = s.kind === 'null';
      var r = mk('rect', { x: cx(k) - cw / 2, y: y, width: cw, height: h, rx: isNull ? h / 2 : 6 }, g);
      r.style.fill = isNull ? 'transparent' : 'var(--w-cell)';
      if (isNull) r.style.strokeDasharray = '5 4';
      var t = mk('text', { x: cx(k), y: y + h / 2 + 1 }, g); t.textContent = s.t;
      if (isNull) { t.style.fill = 'var(--muted)'; t.style.fontSize = '15px'; }
      els.push({ g: g, rect: r, text: t, isNull: isNull });
    });
    var arrows = mk('g', {}, svg);
    return {
      cx: cx, y: y, h: h, cw: cw, n: n,
      set: function (k, state, text) { if (els[k] && !els[k].isNull) D.setCell(els[k], state, text); },
      draw: function (links) {
        arrows.textContent = '';
        links.forEach(function (l) {
          var x1 = cx(l.from), x2 = cx(l.to), my = y + h / 2, d;
          if (l.to === l.from) d = 'M' + (x1 - 12) + ',' + (y + h) + ' C' + (x1 - 46) + ',' + (y + h + 58) + ' ' + (x1 + 46) + ',' + (y + h + 58) + ' ' + (x1 + 12) + ',' + (y + h + 4);
          else if (l.to === l.from + 1) d = 'M' + (x1 + cw / 2) + ',' + (my - 7) + ' L' + (x2 - cw / 2 - 4) + ',' + (my - 7);
          else if (l.to === l.from - 1) d = 'M' + (x1 - cw / 2) + ',' + (my + 9) + ' L' + (x2 + cw / 2 + 4) + ',' + (my + 9);
          else if (l.to > l.from) d = 'M' + x1 + ',' + y + ' C' + x1 + ',' + (y - 46) + ' ' + x2 + ',' + (y - 46) + ' ' + x2 + ',' + (y - 4);
          else d = 'M' + x1 + ',' + (y + h) + ' C' + x1 + ',' + (y + h + 50) + ' ' + x2 + ',' + (y + h + 50) + ' ' + x2 + ',' + (y + h + 4);
          var p = mk('path', { d: d, 'marker-end': 'url(#ah2)', fill: 'none' }, arrows);
          p.style.stroke = l.cls === 'hot' ? 'var(--w-found)' : (l.cls === 'bad' ? 'var(--bad)' : 'var(--w-arrow)'); p.style.strokeWidth = 3;
          if (!D.instant) window.Walk.anim(p, { opacity: [0, 1] }, { duration: 0.3 });
        });
      }
    };
  };

  /** A node-link graph with fixed positions. pts: [{x,y}], edges: [{a,b}], directed: arrowheads. */
  D.graph = function (svg, o) {
    var R = o.r || 22, nodes = [], edges = {};
    (o.edges || []).forEach(function (e) {
      var a = o.pts[e.a], b = o.pts[e.b], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var x2 = o.directed ? b.x - dx / d * (R + 5) : b.x, y2 = o.directed ? b.y - dy / d * (R + 5) : b.y;
      var l = mk('line', { x1: a.x, y1: a.y, x2: x2, y2: y2 }, svg);
      l.style.stroke = 'var(--w-cell-line)'; l.style.strokeWidth = 3; if (o.directed) l.setAttribute('marker-end', 'url(#ah2)');
      edges[e.a + '-' + e.b] = l; if (!o.directed) edges[e.b + '-' + e.a] = l;
    });
    o.pts.forEach(function (p, i) {
      var g = mk('g', { 'class': 'cell' }, svg);
      var r = mk('circle', { cx: p.x, cy: p.y, r: R }, g); r.style.fill = 'var(--w-cell)'; r.style.stroke = 'var(--w-cell-line)'; r.style.strokeWidth = 3;
      var t = mk('text', { x: p.x, y: p.y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g); t.textContent = o.labels ? o.labels[i] : i;
      var sub = mk('text', { x: p.x, y: p.y + R + 18, 'text-anchor': 'middle', 'class': 'm' }, g);
      nodes.push({ g: g, rect: r, text: t, sub: sub });
    });
    return {
      node: function (i, state, sub) {
        var c = nodes[i], st = STATE[state || 'base'];
        window.Walk.anim(c.rect, { fill: cv(st.fill) || st.fill }, null, D.instant);
        window.Walk.anim(c.g, { opacity: st.op }, null, D.instant);
        c.text.style.fill = st.text ? (st.text.charAt(0) === '-' ? cv(st.text) : st.text) : '';
        if (sub != null) c.sub.textContent = sub;
      },
      edge: function (a, b, cls) {
        var l = edges[a + '-' + b]; if (!l) return;
        l.style.stroke = cls === 'tree' ? 'var(--w-arrow)' : (cls === 'look' ? 'var(--w-found)' : (cls === 'bad' ? 'var(--bad)' : 'var(--w-cell-line)'));
        l.style.strokeWidth = cls ? 5 : 3;
      }
    };
  };

  window.Draw = D;
})();
