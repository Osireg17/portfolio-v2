/* Shared "walkthrough" player: a code panel (Java / Python, with line highlighting) above an animated
   stage, with transport controls. A page supplies per-algorithm frames and a stage renderer.

   Walk.mount(root, {
     title: 'VISUALIZATION',
     languages: [{ id: 'java', label: 'Java' }, { id: 'python', label: 'Python' }],
     modes: [{ id, label, code: { java: [...lines], python: [...lines] },
               lineMap: { java: { ID: rowIndexOrArray }, python: {...} },
               frames: function (input) -> [{ lines: ['ID', ...], cap: 'text', ...stateForStage }] }],
     input: { fields: [{ id, label, value, width }], presets: [{ label, values: {id: value} }],
              parse: function (values) -> { ok: true, input } | { ok: false, error } },   // optional
     stage: { init(el), render(frame, ctx) },        // ctx: { prev, index, instant, input, mode }
     summary: function (input) -> text,              // optional line under the caption
     controls: { speed: true, scrubber: true, fullscreen: true, edit: true }   // all default true
   }) -> { go(i), state() }
*/
(function () {
  var KW = {
    java: 'static int long boolean void new return if else while for final public private class null true false break continue',
    python: 'def return if else elif while for in range len not and or None True False break continue pass'
  };
  var LIT = { java: 'null true false', python: 'None True False' };
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function highlight(line, lang) {
    var kw = {}, lit = {}, i;
    (KW[lang] || '').split(' ').forEach(function (w) { kw[w] = 1; });
    (LIT[lang] || '').split(' ').forEach(function (w) { lit[w] = 1; });
    var re = /(\/\/.*|#.*)|("(?:[^"\\]|\\.)*")|\b(\d+)\b|\b([A-Za-z_]\w*)\b/g, out = '', last = 0, m;
    while ((m = re.exec(line))) {
      out += esc(line.slice(last, m.index));
      if (m[1]) out += '<span class="c">' + esc(m[1]) + '</span>';
      else if (m[2] || m[3]) out += '<span class="l">' + esc(m[0]) + '</span>';
      else if (lit[m[4]]) out += '<span class="l">' + m[4] + '</span>';
      else if (kw[m[4]]) out += '<span class="k">' + m[4] + '</span>';
      else out += m[4];
      last = re.lastIndex;
    }
    return out + esc(line.slice(last));
  }

  // Motion transitions: the final style is written first, Motion only animates from the previous value,
  // so an interrupted transition can never leave an element in the wrong state.
  var M = window.Motion && window.Motion.animate;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cssName = { strokeWidth: 'stroke-width', backgroundColor: 'background-color', strokeDashoffset: 'stroke-dashoffset' };
  function anim(el, kf, o, instant) {
    var seq = {}, k, v, from;
    for (k in kf) {
      v = kf[k];
      if (Array.isArray(v)) seq[k] = v;
      else { from = el.style[k] || getComputedStyle(el).getPropertyValue(cssName[k] || k).trim(); if (from && from !== String(v)) seq[k] = [from, v]; }
    }
    for (k in kf) { v = Array.isArray(kf[k]) ? kf[k][kf[k].length - 1] : kf[k]; el.style[k] = v; }
    if (!M || reduce || instant) return;
    for (k in seq) { try { M(el, seq, o || { duration: 0.3, ease: 'easeOut' }); } catch (e) {} return; }
  }

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  window.Walk = {
    anim: anim, reduce: reduce,
    mount: function (root, cfg) {
      var ctl = cfg.controls || {};
      var langs = cfg.languages, modes = cfg.modes;
      var S = { mode: modes[0], lang: store('notes-lang') || langs[0].id, input: null, frames: [], idx: 0, last: -100, timer: null, speed: 1 };
      if (!langs.some(function (l) { return l.id === S.lang; })) S.lang = langs[0].id;

      // ---- DOM ---------------------------------------------------------------------------
      var wrap = el('div', 'walk'); root.appendChild(wrap);
      var head = el('div', 'w-head'); wrap.appendChild(head);
      head.appendChild(el('span', 'w-title', esc(cfg.title || 'VISUALIZATION')));
      head.appendChild(el('span', 'w-spacer'));
      var hideBtn = el('button', 'w-link', 'Hide code'); hideBtn.type = 'button'; head.appendChild(hideBtn);
      var langSel = el('select', 'w-select'); langSel.setAttribute('aria-label', 'Language');
      langs.forEach(function (l) { var o = el('option', '', esc(l.label)); o.value = l.id; langSel.appendChild(o); });
      langSel.value = S.lang; head.appendChild(langSel);
      var fsBtn = el('button', 'w-link', '&#x26F6; Full screen'); fsBtn.type = 'button';
      if (ctl.fullscreen !== false && document.fullscreenEnabled) head.appendChild(fsBtn);

      var bar = el('div', 'w-bar'); wrap.appendChild(bar);
      var seg = el('div', 'w-seg'); seg.setAttribute('role', 'group');
      if (modes.length > 1) { bar.appendChild(seg); }
      modes.forEach(function (m) { var b = el('button', '', esc(m.label)); b.type = 'button'; b.dataset.mode = m.id; seg.appendChild(b); });
      var presetBox = el('span', 'w-presets'); bar.appendChild(presetBox);
      var resetBtn = el('button', 'w-link', 'Reset'); resetBtn.type = 'button'; bar.appendChild(resetBtn);
      var editBtn = el('button', 'w-link', 'Edit input'); editBtn.type = 'button'; bar.appendChild(editBtn);

      var edit = el('form', 'w-edit'); edit.hidden = true; edit.setAttribute('aria-label', 'Edit input');
      var fieldBox = el('span', 'w-fields'); edit.appendChild(fieldBox);
      var apBtn = el('button', 'btn primary', 'Apply'); apBtn.type = 'submit'; edit.appendChild(apBtn);
      var err = el('div', 'w-err'); err.setAttribute('role', 'alert'); edit.appendChild(err);
      wrap.appendChild(edit);
      var inp = null, fieldEls = {};
      function buildInput() {
        inp = S.mode.input || cfg.input || null;
        presetBox.textContent = ''; fieldBox.textContent = ''; fieldEls = {}; err.textContent = '';
        presetBox.style.display = inp && inp.presets && inp.presets.length ? '' : 'none';
        editBtn.style.display = inp && ctl.edit !== false ? '' : 'none';
        resetBtn.style.display = inp ? '' : 'none';
        if (!inp) { edit.hidden = true; return; }
        if (inp.presets && inp.presets.length) {
          presetBox.appendChild(el('span', 'lab', 'Try these examples: '));
          inp.presets.forEach(function (p, i) { var b = el('button', 'w-chip', esc(p.label)); b.type = 'button'; b.dataset.preset = i; presetBox.appendChild(b); });
        }
        inp.fields.forEach(function (f) {
          var lab = el('label', '', esc(f.label)), i = el('input'); i.value = f.value; i.id = 'f-' + f.id;
          if (f.width) i.style.width = f.width; lab.appendChild(i); fieldBox.appendChild(lab); fieldEls[f.id] = i;
        });
      }

      var codeEl = el('div', 'w-code'); codeEl.setAttribute('aria-label', 'Code'); wrap.appendChild(codeEl);
      var stage = el('div', 'w-stage'); wrap.appendChild(stage);
      var cap = el('div', 'w-cap'); cap.setAttribute('aria-live', 'polite'); wrap.appendChild(cap);
      var sum = el('div', 'w-sum'); wrap.appendChild(sum);

      var tr = el('div', 'w-transport'); wrap.appendChild(tr);
      var playB = el('button', 'w-ico', '&#9654;'), backB = el('button', 'w-ico', '&larr;'), nextB = el('button', 'w-ico', '&rarr;');
      [playB, backB, nextB].forEach(function (b) { b.type = 'button'; tr.appendChild(b); });
      playB.setAttribute('aria-label', 'Play'); backB.setAttribute('aria-label', 'Previous step'); nextB.setAttribute('aria-label', 'Next step');
      var range = el('input', 'w-range'); range.type = 'range'; range.min = 0; range.value = 0; range.setAttribute('aria-label', 'Step');
      if (ctl.scrubber !== false) tr.appendChild(range); else tr.appendChild(el('span', 'w-spacer'));
      var count = el('span', 'w-count'); tr.appendChild(count);
      var speedSel = el('select', 'w-select'); speedSel.setAttribute('aria-label', 'Speed');
      [['0.5', '0.5x'], ['1', '1x'], ['2', '2x']].forEach(function (s) { var o = el('option', '', s[1]); o.value = s[0]; speedSel.appendChild(o); });
      speedSel.value = '1'; if (ctl.speed !== false) tr.appendChild(speedSel);

      cfg.stage.init(stage);

      // ---- code panel --------------------------------------------------------------------
      var rows = [];
      function buildCode() {
        var lines = S.mode.code[S.lang] || S.mode.code[langs[0].id];
        codeEl.textContent = ''; rows = [];
        lines.forEach(function (ln) { var d = el('div', 'ln', highlight(ln, S.lang) || ' '); codeEl.appendChild(d); rows.push(d); });
      }
      function rowsFor(ids) {
        var map = (S.mode.lineMap[S.lang] || S.mode.lineMap[langs[0].id]), set = {};
        (ids || []).forEach(function (id) { var r = map[id]; if (r == null) return; [].concat(r).forEach(function (k) { set[k] = 1; }); });
        return set;
      }

      // ---- state -------------------------------------------------------------------------
      function readInput() {
        var vals = {};
        inp && inp.fields.forEach(function (f) { vals[f.id] = fieldEls[f.id].value; });
        return vals;
      }
      function apply(vals) {
        var r = inp ? inp.parse(vals) : { ok: true, input: null };
        if (!r.ok) { err.textContent = r.error; return false; }
        if (inp) err.textContent = '';
        S.input = r.input; rebuild(); return true;
      }
      function rebuild() {
        S.frames = S.mode.frames(S.input);
        S.idx = 0; S.last = -100;
        range.max = S.frames.length - 1;
        var sf = S.mode.summary || cfg.summary; sum.textContent = sf ? sf(S.input) : '';
        buildCode(); draw(0);
      }
      // When the code panel is height-capped (phones), scroll it, and only it, to the highlighted line.
      function showLine() {
        if (codeEl.scrollHeight <= codeEl.clientHeight) return;
        var row = codeEl.querySelector('.ln.on'); if (!row) return;
        var top = row.getBoundingClientRect().top - codeEl.getBoundingClientRect().top;
        if (top < 20 || top > codeEl.clientHeight - 60) codeEl.scrollTop += top - codeEl.clientHeight / 3;
      }
      function draw(i) {
        i = Math.max(0, Math.min(S.frames.length - 1, i));
        var instant = Math.abs(i - S.last) !== 1 || i < S.last;
        var prev = S.last >= 0 ? S.frames[S.last] : null;
        S.last = i; S.idx = i;
        var f = S.frames[i], on = rowsFor(f.lines);
        rows.forEach(function (r, k) { r.classList.toggle('on', !!on[k]); });
        showLine();
        cap.textContent = f.cap || '';
        range.value = i; count.textContent = (i + 1) + ' / ' + S.frames.length;
        backB.disabled = i === 0; nextB.disabled = i === S.frames.length - 1;
        cfg.stage.render(f, { prev: prev, index: i, instant: instant, input: S.input, mode: S.mode.id });
        syncPlay();
      }
      function syncPlay() {
        var p = S.timer !== null;
        playB.innerHTML = p ? '&#10074;&#10074;' : (S.idx >= S.frames.length - 1 ? '&#8635;' : '&#9654;');
        playB.setAttribute('aria-label', p ? 'Pause' : (S.idx >= S.frames.length - 1 ? 'Replay' : 'Play'));
      }
      function delay() { return 1500 / S.speed; }
      function tick() {
        if (S.idx >= S.frames.length - 1) { S.timer = null; syncPlay(); return; }
        draw(S.idx + 1);
        S.timer = S.idx >= S.frames.length - 1 ? null : setTimeout(tick, delay());
        syncPlay();
      }
      function play() { if (S.idx >= S.frames.length - 1) draw(0); if (S.timer !== null) clearTimeout(S.timer); S.timer = setTimeout(tick, delay()); syncPlay(); }
      function pause() { if (S.timer !== null) { clearTimeout(S.timer); S.timer = null; } syncPlay(); }

      function setMode(id) {
        modes.forEach(function (m) { if (m.id === id) S.mode = m; });
        buildInput();
        if (inp) { var r0 = inp.parse(readInput()); S.input = r0.ok ? r0.input : null; } else S.input = null;
        [].forEach.call(seg.children, function (b) { b.classList.toggle('on', b.dataset.mode === S.mode.id); b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode.id)); });
        pause(); rebuild(); if (!reduce) play();
      }

      // ---- events ------------------------------------------------------------------------
      playB.onclick = function () { if (S.timer !== null) pause(); else play(); };
      backB.onclick = function () { pause(); draw(S.idx - 1); };
      nextB.onclick = function () { pause(); draw(S.idx + 1); };
      range.oninput = function () { pause(); draw(+range.value); };
      speedSel.onchange = function () { S.speed = +speedSel.value; if (S.timer !== null) { clearTimeout(S.timer); S.timer = setTimeout(tick, delay()); } };
      langSel.onchange = function () { S.lang = langSel.value; store('notes-lang', S.lang); buildCode(); draw(S.idx); };
      window.addEventListener('storage', function (e) {
        if (e.key === 'notes-lang' && e.newValue && e.newValue !== S.lang && langs.some(function (l) { return l.id === e.newValue; })) {
          S.lang = e.newValue; langSel.value = S.lang; buildCode(); draw(S.idx);
        }
      });
      hideBtn.onclick = function () { var h = codeEl.classList.toggle('hide'); hideBtn.textContent = h ? 'Show code' : 'Hide code'; };
      fsBtn.onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else if (wrap.requestFullscreen) wrap.requestFullscreen(); };
      seg.onclick = function (e) { var m = e.target.dataset && e.target.dataset.mode; if (m) setMode(m); };
      bar.onclick = function (e) {
        var p = e.target.dataset && e.target.dataset.preset;
        if (p === undefined || p === null) return;
        var vals = inp.presets[+p].values;
        for (var id in vals) fieldEls[id].value = vals[id];
        pause(); if (apply(readInput()) && !reduce) play();
      };
      resetBtn.onclick = function () {
        if (inp) inp.fields.forEach(function (f) { fieldEls[f.id].value = f.value; });
        pause(); if (apply(readInput()) && !reduce) play();
      };
      editBtn.onclick = function () { edit.hidden = !edit.hidden; };
      edit.onsubmit = function (e) { e.preventDefault(); pause(); if (apply(readInput()) && !reduce) play(); };
      document.addEventListener('keydown', function (e) {
        var t = (e.target && e.target.tagName) || '';
        if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return;
        if (e.key === 'ArrowRight') { pause(); draw(S.idx + 1); }
        else if (e.key === 'ArrowLeft') { pause(); draw(S.idx - 1); }
        else if (e.key === ' ' && t !== 'BUTTON') { e.preventDefault(); playB.click(); }
      });

      // ---- start -------------------------------------------------------------------------
      setMode(S.mode.id);
      return {
        go: function (i) { pause(); draw(i); },
        play: play, pause: pause, playing: function () { return S.timer !== null; },
        setLang: function (l) { langSel.value = l; langSel.onchange(); },
        setMode: setMode,
        state: function () { return { index: S.idx, frame: S.frames[S.idx], count: S.frames.length, lang: S.lang, mode: S.mode.id, input: S.input }; }
      };
    }
  };
})();
