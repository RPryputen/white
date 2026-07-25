/* =========================================================
   DATAFLOW — интро-анимация, 3D-ядро и скролл-эффекты
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     1. Заголовок: разбивка на слова для «выезда» снизу
     --------------------------------------------------------- */
  function splitWords() {
    document.querySelectorAll('[data-split]').forEach(function (el) {
      var words = el.textContent.trim().split(/\s+/);
      el.textContent = '';
      words.forEach(function (word, i) {
        var wrap = document.createElement('span');
        wrap.className = 'w';
        var inner = document.createElement('i');
        inner.textContent = word;
        inner.style.setProperty('--i', i);
        wrap.appendChild(inner);
        el.appendChild(wrap);
        if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
    });
  }

  /* ---------------------------------------------------------
     2. Изометрические «коробки»: из data-атрибутов строим
        5 граней (верх + 4 стены) в CSS 3D
     --------------------------------------------------------- */
  function buildBoxes() {
    var FACES = ['top', 's', 'e', 'n', 'w'];

    document.querySelectorAll('[data-box]').forEach(function (box) {
      var w = +box.dataset.w || 40;
      var d = +box.dataset.d || 40;
      var h = +box.dataset.h || 40;
      var x = +box.dataset.x || 0;
      var y = +box.dataset.y || 0;
      var z = +box.dataset.z || 0;

      box.style.width = w + 'px';
      box.style.height = d + 'px';
      box.style.transform = 'translate3d(' + x + 'px,' + y + 'px,' + z + 'px)';

      FACES.forEach(function (name) {
        var f = document.createElement('span');
        f.className = 'face face--' + name;

        if (name === 'top') {
          f.style.width = w + 'px';
          f.style.height = d + 'px';
          f.style.transform = 'translateZ(' + h + 'px)';
        } else if (name === 's' || name === 'n') {
          f.style.width = w + 'px';
          f.style.height = h + 'px';
          f.style.transform =
            'translate3d(0,' + (name === 's' ? d : 0) + 'px,0) rotateX(-90deg)';
        } else {
          f.style.width = h + 'px';
          f.style.height = d + 'px';
          f.style.transform =
            'translate3d(' + (name === 'e' ? w : 0) + 'px,0,0) rotateY(-90deg)';
        }
        box.appendChild(f);
      });
    });
  }

  /* ---------------------------------------------------------
     3. Восходящие частицы данных внутри ядра
     --------------------------------------------------------- */
  function buildSparks() {
    var host = document.getElementById('sparks');
    if (!host || reduced) return;

    var colors = ['#8ddfd6', '#c0a6ec', '#9dc0f0', '#eccb9d'];
    var total = window.innerWidth < 700 ? 14 : 26;

    for (var i = 0; i < total; i++) {
      var s = document.createElement('span');
      s.className = 'spark';
      s.style.setProperty('--x', (Math.random() * 300 - 150).toFixed(0) + 'px');
      s.style.setProperty('--y', (Math.random() * 300 - 150).toFixed(0) + 'px');
      s.style.setProperty('--sc', colors[i % colors.length]);
      s.style.setProperty('--dur', (4 + Math.random() * 4).toFixed(2) + 's');
      s.style.setProperty('--dl', (-Math.random() * 6).toFixed(2) + 's');
      host.appendChild(s);
    }
  }

  /* ---------------------------------------------------------
     4. Наклон ядра за курсором
     --------------------------------------------------------- */
  function initTilt() {
    var stage = document.getElementById('stage');
    if (!stage || reduced || window.matchMedia('(hover: none)').matches) return;

    var tx = 0, ty = 0, cx = 0, cy = 0, raf = null;

    function loop() {
      cx += (tx - cx) * 0.07;
      cy += (ty - cy) * 0.07;
      stage.style.setProperty('--tiltx', cy.toFixed(2) + 'deg');
      stage.style.setProperty('--tilty', cx.toFixed(2) + 'deg');
      if (Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = null;
      }
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }

    window.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      tx = ((e.clientX - (r.left + r.width / 2)) / r.width) * 14;
      ty = ((e.clientY - (r.top + r.height / 2)) / r.height) * -10;
      kick();
    }, { passive: true });

    window.addEventListener('pointerleave', function () { tx = 0; ty = 0; kick(); });
  }

  /* ---------------------------------------------------------
     5. Появление блоков при прокрутке
     --------------------------------------------------------- */
  function initReveal() {
    var targets = document.querySelectorAll('[data-anim],[data-step]');

    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });

    var heroItems = [];
    targets.forEach(function (el) {
      // элементы hero играют интро сразу, без ожидания скролла
      if (el.closest('.hero')) { heroItems.push(el); return; }
      io.observe(el);
    });
    // следующий кадр — чтобы браузер успел применить начальное состояние
    // и transition действительно проигрался
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        heroItems.forEach(function (el) { el.classList.add('is-in'); });
      });
    });
  }

  /* ---------------------------------------------------------
     6. Счётчики
     --------------------------------------------------------- */
  function initCounters() {
    var nums = document.querySelectorAll('[data-count]');
    if (!nums.length) return;

    function run(el) {
      var end = parseFloat(el.dataset.count);
      var dec = +el.dataset.decimals || 0;
      var suffix = el.dataset.suffix || '';
      var dur = 1600;
      var t0 = null;

      if (reduced) {
        el.textContent = end.toFixed(dec) + suffix;
        return;
      }
      function frame(t) {
        if (t0 === null) t0 = t;
        var p = Math.min((t - t0) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (end * eased).toFixed(dec) + suffix;
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    if (!('IntersectionObserver' in window)) {
      nums.forEach(run);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    nums.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------
     7. Главный скролл-цикл
     --------------------------------------------------------- */
  function initScroll() {
    var hero = document.getElementById('hero');
    var nav = document.getElementById('nav');
    var bar = document.getElementById('progressBar');
    var hint = document.getElementById('scrollHint');
    var steps = Array.prototype.slice.call(document.querySelectorAll('.step'));
    var flowSection = document.getElementById('flow');
    var flowMeter = document.getElementById('flowMeter');
    var ticking = false;

    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    function update() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset;
      var vh = window.innerHeight;

      /* прогресс всей страницы */
      var max = document.documentElement.scrollHeight - vh;
      if (bar) bar.style.width = (max > 0 ? clamp(y / max) * 100 : 0) + '%';

      /* прогресс hero → CSS-переменная --sp (вращение и уход ядра) */
      var sp = hero ? clamp(y / (hero.offsetHeight * 0.85)) : 0;
      root.style.setProperty('--sp', sp.toFixed(4));

      /* шапка */
      if (nav) nav.classList.toggle('is-stuck', y > 24);

      /* подсказка */
      if (hint) hint.classList.toggle('is-hidden', sp > 0.04);

      /* активный шаг пайплайна + индикатор */
      if (steps.length) {
        var center = vh * 0.5;
        var best = -1, bestDist = Infinity;
        steps.forEach(function (s, i) {
          var r = s.getBoundingClientRect();
          var dist = Math.abs(r.top + r.height / 2 - center);
          if (dist < bestDist) { bestDist = dist; best = i; }
        });
        steps.forEach(function (s, i) {
          s.classList.toggle('is-active', i === best && bestDist < vh * 0.45);
        });
      }
      if (flowSection && flowMeter) {
        var r2 = flowSection.getBoundingClientRect();
        var p = clamp((vh * 0.6 - r2.top) / r2.height);
        flowMeter.style.width = (p * 100) + '%';
      }
    }

    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  /* ---------------------------------------------------------
     init
     --------------------------------------------------------- */
  splitWords();
  buildBoxes();
  buildSparks();
  initTilt();
  initReveal();
  initCounters();
  initScroll();
})();
