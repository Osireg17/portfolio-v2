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
