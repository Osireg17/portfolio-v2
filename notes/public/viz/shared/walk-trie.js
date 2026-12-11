/* Multiway-tree drawing for trie walkthroughs (used with walk.js and walk-draw.js).
   Nodes are a flat list [{id, p, t, word, slot}]: parent id (-1 for the root), the text shown in the node, whether a
   word ends there, and `slot`, which orders siblings (a letter, or 0/1/2 for the lo/eq/hi links of a ternary trie). */
(function () {
  var D = window.Draw, T = {};

  function layout(nodes, ternary) {
    var by = {}, kids = {}, pos = {}, next = 0, depth = 0;
    nodes.forEach(function (n) { by[n.id] = n; kids[n.id] = []; });
    var root = null;
    nodes.forEach(function (n) { if (n.p < 0) root = n; else kids[n.p].push(n); });
    for (var k in kids) kids[k].sort(function (a, b) { return a.slot < b.slot ? -1 : a.slot > b.slot ? 1 : 0; });
    // Each leaf takes the next free column, wide enough for its label. A parent sits above its children,
    // except in a ternary trie, where it sits directly above its middle child.
    function width(n) { return Math.max(46, n.t.length * 12 + 24); }
    (function place(n, d) {
      if (d > depth) depth = d;
      var c = kids[n.id], w = width(n);
      function own() { var x = next + w / 2; next += w + 8; return x; }
      if (ternary) {
        var lo = c.filter(function (x) { return x.slot === 0; })[0], eq = c.filter(function (x) { return x.slot === 1; })[0], hi = c.filter(function (x) { return x.slot === 2; })[0];
        if (lo) place(lo, d + 1);
        var x;
        if (eq) { place(eq, d + 1); x = pos[eq.id].x; } else x = own();
        pos[n.id] = { x: x, d: d, w: w };
        if (hi) place(hi, d + 1);
      } else if (!c.length) {
        pos[n.id] = { x: own(), d: d, w: w };
      } else {
        var start = next;
        c.forEach(function (x) { place(x, d + 1); });
        var span = next - start;
        if (span < w + 8) {                          // a label wider than its subtree: shift the subtree to make room
          (function shift(m) { kids[m.id].forEach(function (x) { pos[x.id].x += (w + 8 - span) / 2; shift(x); }); })(n);
          next = start + w + 8;
        }
        pos[n.id] = { x: (pos[c[0].id].x + pos[c[c.length - 1].id].x) / 2, d: d, w: w };
      }
    })(root, 0);
    return { pos: pos, width: next - 8, depth: depth };
  }

  /** o: {W, top, st: {id: 'on'|'found'|'bad'}, ternary}. Returns the y below the lowest node. */
  T.draw = function (svg, nodes, o) {
    if (!nodes.length) return o.top || 60;
    var L = layout(nodes, o.ternary), W = o.W || 760, top = o.top || 60, rg = 60, H = 36;
    var scale = Math.min(1, (W - 32) / L.width), x0 = (W - L.width * scale) / 2;
    function X(id) { return x0 + L.pos[id].x * scale; }
    function Y(id) { return top + L.pos[id].d * rg; }
    var g = D.mk('g', {}, svg);
    nodes.forEach(function (n) {
      if (n.p < 0) return;
      var l = D.mk('line', { x1: X(n.p), y1: Y(n.p), x2: X(n.id), y2: Y(n.id) }, g);
      var side = o.ternary && n.slot !== 1;
      l.style.stroke = 'var(--w-cell-line)'; l.style.strokeWidth = side ? 2 : 3;
      if (side) l.style.strokeDasharray = '6 5';
    });
    nodes.forEach(function (n) {
      var st = (o.st && o.st[n.id]) || '', w = Math.max(36, L.pos[n.id].w - 10) * scale, x = X(n.id), y = Y(n.id);
      if (n.word) {                                    // a ring marks "a word ends here"
        var ring = D.mk('rect', { x: x - w / 2 - 5, y: y - H / 2 - 5, width: w + 10, height: H + 10, rx: (H + 10) / 2 }, g);
        ring.style.fill = 'none'; ring.style.stroke = 'var(--ok, #1a7f37)'; ring.style.strokeWidth = 3;
      }
      var b = D.mk('g', { 'class': 'box' + (st ? ' ' + st : '') }, g);
      D.mk('rect', { x: x - w / 2, y: y - H / 2, width: w, height: H, rx: H / 2 }, b);
      D.mk('text', { x: x, y: y + 1 }, b).textContent = n.t;
    });
    return top + L.depth * rg + H / 2 + 8;
  };

  window.TrieDraw = T;
})();
