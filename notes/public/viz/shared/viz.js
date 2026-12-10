/* Shared helpers for embedded visualisations (same-origin iframes inside the notes site). */
(function () {
  var de = document.documentElement;

  // Follow the parent page's light/dark theme.
  function theme() {
    try {
      var t = parent.document.documentElement.getAttribute('data-theme');
      if (t) de.setAttribute('data-theme', t);
    } catch (e) {}
  }
  theme();
  try {
    new MutationObserver(theme).observe(parent.document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
  } catch (e) {}

  // Tell the parent how tall we are so it can size the iframe to fit.
  var lastH = 0;
  function post() {
    if (parent === window) return;
    var h = Math.ceil(document.body.offsetHeight);
    if (Math.abs(h - lastH) <= 1) return; // ignore sub-pixel jitter
    lastH = h;
    parent.postMessage({ type: 'viz-height', h: h }, '*');
  }
  if (window.ResizeObserver) new ResizeObserver(post).observe(document.body);
  window.addEventListener('load', post);

  // Phones: scaling a 760-wide diagram into a ~360px screen leaves its labels unreadably small. Keep wide
  // SVGs at 80% of their drawn size inside a sideways-scrolling box, and scroll to the highlighted part.
  var narrow = window.matchMedia && matchMedia('(max-width: 600px)');
  var fit = false, timer = null;
  var ACTIVE = '.box.on, .box.found, .box.bad, .edge.on, .edge.ok, .edge.bad, .node.hot';

  function pan(svg) {
    var vb = svg.viewBox && svg.viewBox.baseVal, box = svg.parentElement;
    if (!vb || vb.width < 480) return;
    if (!box.classList.contains('vz-pan')) {
      if (!narrow.matches) return;
      box = document.createElement('div'); box.className = 'vz-pan';
      svg.parentNode.insertBefore(box, svg); box.appendChild(svg);
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vz-fit';
      btn.textContent = 'Fit to width';
      btn.onclick = function () {
        fit = !fit;
        [].forEach.call(document.querySelectorAll('.vz-fit'), function (b) { b.textContent = fit ? 'Zoom in' : 'Fit to width'; });
        [].forEach.call(document.querySelectorAll('.vz-pan'), function (p) { p.vzKey = null; });
        layout();
      };
      box.parentNode.insertBefore(btn, box.nextSibling);
    }
    // max-height would letterbox a zoomed SVG, so it is lifted along with the width.
    var zoom = narrow.matches && !fit;
    svg.style.minWidth = zoom ? Math.round(vb.width * 0.8) + 'px' : '';
    svg.style.maxHeight = zoom ? 'none' : '';
    if (!zoom) return;
    var l = Infinity, r = -Infinity, origin = svg.getBoundingClientRect().left;
    [].forEach.call(svg.querySelectorAll(ACTIVE), function (e) {
      var b = e.getBoundingClientRect();
      if (b.width || b.height) { l = Math.min(l, b.left - origin); r = Math.max(r, b.right - origin); }
    });
    var none = l === Infinity, key = none ? 'none' : Math.round(l) + ':' + Math.round(r);
    if (box.vzKey === key) return;                       // nothing new to show: leave the reader's swipe alone
    var first = box.vzKey == null; box.vzKey = key;
    // Walkthrough stages are drawn centred; the other diagrams read from the left.
    if (none) { if (first && svg.classList.contains('wsvg')) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2; return; }
    if (l < box.scrollLeft || r > box.scrollLeft + box.clientWidth) box.scrollLeft = (l + r - box.clientWidth) / 2;
  }
  function layout() { [].forEach.call(document.querySelectorAll('svg[viewBox]'), pan); }
  function later() { clearTimeout(timer); timer = setTimeout(layout, 60); }
  if (narrow && window.MutationObserver) {
    new MutationObserver(later).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'viewBox'] });
    window.addEventListener('load', later);
    window.addEventListener('resize', later);
  }

  /**
   * Highlight a sequence of SVG edges one after another.
   * steps: array of [elementId, className] e.g. [['e1','ok'], ['e2','ok']]
   * Resolves when the last edge has been lit.
   */
  window.vizTrace = function (svg, steps, ms) {
    var edges = svg.querySelectorAll('.edge');
    for (var k = 0; k < edges.length; k++) edges[k].classList.remove('on', 'ok', 'bad');
    var i = 0;
    return new Promise(function (resolve) {
      (function next() {
        if (i >= steps.length) return resolve();
        var el = svg.querySelector('#' + steps[i][0]);
        if (el) el.classList.add(steps[i][1]);
        i++;
        setTimeout(next, ms || 380);
      })();
    });
  };

  window.vizFmt = function (n, d) { return Number(n).toFixed(d == null ? 1 : d); };
})();
