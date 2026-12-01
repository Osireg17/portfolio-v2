/* Merge an adjacent Java + Python code block pair into one block with a Java / Python switch.
   Without JavaScript both blocks stay visible one after the other. The choice is shared by every
   pair on the page and remembered between pages (the same key the walkthrough players could use). */
(function () {
  var KEY = 'notes-code-lang';
  function lang(block) {
    var pre = block && block.classList && block.classList.contains('expressive-code') ? block.querySelector('pre[data-language]') : null;
    return pre ? pre.getAttribute('data-language') : null;
  }
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function remember(l) { try { localStorage.setItem(KEY, l); } catch (e) { } }
  var groups = [];
  function show(l) {
    groups.forEach(function (g) {
      g.tabs.forEach(function (t) {
        var on = t.lang === l;
        t.btn.setAttribute('aria-selected', String(on));
        t.btn.tabIndex = on ? 0 : -1;
        t.block.hidden = !on;
      });
    });
  }
  function init() {
    var all = Array.prototype.slice.call(document.querySelectorAll('.expressive-code'));
    all.forEach(function (a) {
      var b = a.nextElementSibling;
      if (!a.parentNode || a.closest('.lang-tabs')) return;
      var la = lang(a), lb = lang(b);
      if (!((la === 'java' && lb === 'python') || (la === 'python' && lb === 'java'))) return;
      var wrap = document.createElement('div'); wrap.className = 'lang-tabs';
      var bar = document.createElement('div'); bar.className = 'lang-tabs-bar'; bar.setAttribute('role', 'tablist');
      a.parentNode.insertBefore(wrap, a); wrap.appendChild(bar); wrap.appendChild(a); wrap.appendChild(b);
      var g = { tabs: [] };
      [[a, la], [b, lb]].forEach(function (p) {
        var btn = document.createElement('button'); btn.type = 'button'; btn.setAttribute('role', 'tab');
        btn.textContent = p[1] === 'java' ? 'Java' : 'Python';
        btn.addEventListener('click', function () { remember(p[1]); show(p[1]); });
        bar.appendChild(btn); g.tabs.push({ lang: p[1], btn: btn, block: p[0] });
      });
      groups.push(g);
    });
    if (groups.length) show(saved() === 'python' ? 'python' : 'java');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
