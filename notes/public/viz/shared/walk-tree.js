/* Binary-tree drawing for walkthrough stages (used with walk.js and walk-draw.js).
   A tree node is a plain object {k, id, l, r, c, s}: key, optional unique id (states are keyed by id, else by key),
   left, right, colour ('R' or 'B', optional) and an optional sub-label in `s`. The whole tree is redrawn every frame, because insertions and rotations change its shape. */
(function () {
  var D = window.Draw, T = {};

  T.clone = function (n) { return n ? { k: n.k, id: n.id, l: T.clone(n.l), r: T.clone(n.r), c: n.c, s: n.s } : null; };

  /** x = in-order position, d = depth. Returns {nodes, depth}. */
  T.layout = function (root) {
    var nodes = [], i = 0, depth = 0;
    (function go(n, d) {
      if (!n) return;
      go(n.l, d + 1); n.x = i++; n.d = d; if (d > depth) depth = d; nodes.push(n); go(n.r, d + 1);
    })(root, 0);
    return { nodes: nodes, depth: depth, count: i };
  };

  /** Draw the tree into svg. o: {W, top, st: {key: state}, ring: {key: state}, label: {key: text}, rowGap, minH}.
      Returns the y after the lowest node, so callers can place text under it. */
  T.draw = function (svg, root, o) {
    var L = T.layout(root), W = o.W || 760, top = o.top || 40, rg = o.rowGap || 62, R = 22;
    var xs = Math.min(66, (W - 2 * R - 24) / Math.max(1, L.count - 1));
    var x0 = (W - xs * (L.count - 1)) / 2;
    L.nodes.forEach(function (n) { n.px = x0 + n.x * xs; n.py = top + n.d * rg; });
    var g = D.mk('g', {}, svg);
    L.nodes.forEach(function (n) {
      [n.l, n.r].forEach(function (c) {
        if (!c) return;
        var ln = D.mk('line', { x1: n.px, y1: n.py, x2: c.px, y2: c.py }, g);
        ln.style.stroke = 'var(--w-cell-line)'; ln.style.strokeWidth = 3;
      });
    });
    L.nodes.forEach(function (n) {
      var id = n.id != null ? n.id : n.k;           // states and labels are keyed by id when nodes have one
      var st = (o.st && o.st[id]) || '', ring = o.ring && o.ring[id];
      var b = D.mk('g', { 'class': 'box' + (st ? ' ' + st : '') }, g);
      var r = D.mk('rect', { x: n.px - R, y: n.py - R, width: 2 * R, height: 2 * R, rx: R }, b);
      var t = D.mk('text', { x: n.px, y: n.py + 1 }, b); t.textContent = n.k;
      if (n.c) {                                   // red-black: the colour is the node's fill
        r.style.fill = n.c === 'R' ? '#d1242f' : '#24292f'; r.style.stroke = n.c === 'R' ? '#a40e26' : '#6e7781'; t.style.fill = '#fff';
      }
      if (ring) { r.style.stroke = 'var(--w-' + (ring === 'bad' ? 'on' : ring) + ')'; if (ring === 'bad') r.style.stroke = 'var(--bad)'; r.style.strokeWidth = 6; }
      var lab = (o.label && o.label[id] != null) ? o.label[id] : n.s;
      if (lab != null && lab !== '') {
        var s = D.mk('text', { x: n.px + R + 3, y: n.py - R + 4, 'class': 'm' }, g); s.textContent = lab; s.setAttribute('text-anchor', 'start');
      }
    });
    return top + L.depth * rg + R;
  };

  /** Height needed for a tree of the given depth. */
  T.height = function (depth, extra) { return 40 + depth * 62 + 22 + (extra || 0) + 16; };

  window.TreeDraw = T;
})();
