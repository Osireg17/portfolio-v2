/* Shared step-through engine. A page supplies the steps and a render() function; this handles the
   progress dots, narration, Back / Next / Restart, and the arrow keys. No timers, no animation loop.

   Expected markup: #dots, #title, #text, #back, #next, #restart.

   VizSteps.mount({
     steps:     [{ t: 'Title', x: 'Narration', free: true? }, ...],
     render:    function (index, step) { ... draw the stage for this step ... },
     onRestart: function () { ... reset any free-play state ... }
   }) -> { go(n), index(), render() }
*/
(function () {
  var $ = function (id) { return document.getElementById(id); };
  window.VizSteps = {
    mount: function (cfg) {
      var steps = cfg.steps, i = 0, LAST = steps.length - 1;

      function render() {
        var st = steps[i], h = '', k;
        $('title').textContent = (i + 1) + '. ' + st.t;
        $('text').textContent = st.x;
        for (k = 0; k < steps.length; k++) {
          h += '<button class="dot ' + (k === i ? 'now' : k < i ? 'done' : '') + '" data-k="' + k +
               '" aria-label="Go to step ' + (k + 1) + '"></button>';
        }
        $('dots').innerHTML = h + '<span class="count">step ' + (i + 1) + ' of ' + steps.length + '</span>';
        $('back').disabled = i === 0;
        $('next').disabled = i === LAST;
        if (cfg.render) cfg.render(i, st);
      }
      function go(n) { i = Math.max(0, Math.min(LAST, n)); render(); }

      $('next').onclick = function () { go(i + 1); };
      $('back').onclick = function () { go(i - 1); };
      $('restart').onclick = function () { if (cfg.onRestart) cfg.onRestart(); go(0); };
      $('dots').onclick = function (e) {
        var k = e.target.getAttribute && e.target.getAttribute('data-k');
        if (k !== null && k !== undefined) go(+k);
      };
      document.addEventListener('keydown', function (e) {
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return; // let sliders use the arrow keys
        if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1);
      });

      render();
      return { go: go, index: function () { return i; }, render: render };
    }
  };
})();
