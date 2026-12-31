/* =========================================================
   Sumit Pramanik — Portfolio interactions (vanilla JS)
   Everything here is progressive enhancement: the page is
   fully readable without it.
   ========================================================= */
(function () {
  'use strict';

  window.__portfolioReady = true; // tells the inline failsafe in index.html that JS loaded
  var root = document.documentElement;
  root.classList.add('js');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Footer year ---------- */
  var yearEl = document.querySelector('[data-year]');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Scroll-driven effects (progress bar, nav, glows) ---------- */
  var bar = document.querySelector('.scroll-progress__bar');
  var nav = document.querySelector('.nav');
  var orbs = Array.prototype.slice.call(document.querySelectorAll('.ambient__orb'));
  var ticking = false;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var max = root.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

    if (bar) bar.style.transform = 'scaleX(' + p + ')';
    if (nav) nav.classList.toggle('is-scrolled', y > 12);

    if (!reduceMotion) {
      orbs.forEach(function (orb) {
        var speed = parseFloat(orb.getAttribute('data-speed')) || 0;
        orb.style.transform = 'translate3d(0,' + (y * speed).toFixed(1) + 'px,0)';
      });
    }
    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Colour themes ---------- */
  var themeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-set-theme]'));
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var themeRun = 0;
  function currentTheme() { return root.getAttribute('data-theme') || 'purple'; }
  // Liquid highlight behind the selected colour: stretches towards the new one, then settles
  var lens = document.createElement('span'), lensX = null;
  lens.className = 'themes__lens'; lens.setAttribute('aria-hidden', 'true');
  if (themeBtns.length) themeBtns[0].parentNode.insertBefore(lens, themeBtns[0]);
  function moveLens() {
    var btn = themeBtns.filter(function (b) { return b.getAttribute('data-set-theme') === currentTheme(); })[0];
    if (!btn) return;
    var x = btn.offsetLeft + btn.offsetWidth / 2 - lens.offsetWidth / 2, from = lensX;
    if (x === from) return;
    lensX = x;
    lens.style.transform = 'translateX(' + x + 'px)';
    if (from === null || reduceMotion || !lens.animate) return;
    var size = lens.offsetWidth, far = Math.abs(x - from), dir = x > from ? 1 : -1;
    // px = where the drop is centred, w = its width, sy = its height
    function at(px, w, sy, more) {
      var k = more || {};
      k.width = w + 'px'; k.transform = 'translateX(' + (px - (w - size) / 2) + 'px) scaleY(' + sy + ')';
      return k;
    }
    lens.animate([
      at(from, size, 1, { easing: 'cubic-bezier(.5, 0, .7, .6)' }),
      at((from + x) / 2, size + far * 0.7, 0.76, { offset: 0.38, easing: 'cubic-bezier(.2, .5, .4, 1)' }),
      at(x + dir * 4, size * 0.88, 1.1, { offset: 0.66, easing: 'ease-in-out' }),
      at(x - dir * 2, size * 1.07, 0.95, { offset: 0.84, easing: 'ease-in-out' }),
      at(x, size, 1)
    ], { duration: 780 });
  }
  window.addEventListener('resize', moveLens);
  function markTheme() {
    moveLens();
    themeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-set-theme') === currentTheme())); });
    if (themeMeta) themeMeta.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--bg-night').trim());
  }
  function applyTheme(name) {
    root.classList.add('theme-swap'); // no half-way colour fades while the circle opens
    if (name === 'purple') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', name);
    setCustomVars(name === 'custom' ? custom.vars : null);
    markTheme();
    void root.offsetWidth;
    root.classList.remove('theme-swap');
  }

  // Custom theme: every colour is worked out from the hue and intensity the visitor picks
  function hslToRgb(h, s, l) {
    function f(n) { var k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
    return [f(0), f(8), f(4)];
  }
  function toHex(c) { return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function hexToHs(hex) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, h = 0;
    if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: Math.round(h * 60) % 360, s: d ? d / (1 - Math.abs(max + min - 1)) : 0 };
  }
  function whiteContrast(c) {
    var l = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 1.05 / (0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] + 0.05);
  }
  function makeCustom(hex) {
    var hs = hexToHs(hex), h = hs.h, s = hs.s;
    function c(sat, l) { return hslToRgb(h, s * sat, l); }
    // Brightest button colour that still keeps white text readable
    function accent(ratio) { var l = 0.6; while (l > 0.1 && whiteContrast(c(0.85, l)) < ratio) l -= 0.01; return c(0.85, l); }
    var vars = {}, set = {
      night: c(0.75, 0.06), obsidian: c(0.75, 0.12), plum: c(0.7, 0.18), indigo: c(0.72, 0.27),
      violet: accent(6), 'violet-2': accent(4.6),
      'lav-1': c(0.75, 0.69), 'lav-2': c(0.85, 0.78), 'lav-3': c(0.95, 0.87),
      text: c(0.9, 0.97), 'text-2': c(0.8, 0.95), muted: c(0.45, 0.82), faint: c(0.35, 0.69), 'on-accent': [255, 255, 255]
    };
    Object.keys(set).forEach(function (k) { vars['--c-' + k] = set[k].join(' '); });
    vars['--grad-1'] = toHex(c(0.9, 0.82)); vars['--grad-2'] = toHex(c(0.8, 0.62)); vars['--grad-3'] = toHex(c(0.9, 0.76));
    vars['--orb-1'] = toHex(c(0.8, 0.42)); vars['--orb-2'] = toHex(c(0.8, 0.34)); vars['--orb-3'] = toHex(c(0.8, 0.52)); vars['--orb-opacity'] = '.6';
    vars['--select-arrow'] = 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 12\'%3E%3Cpath d=\'m3 4.5 3 3 3-3\' fill=\'none\' stroke=\'%23' + toHex(set['lav-2']).slice(1) + '\' stroke-width=\'1.6\' stroke-linecap=\'round\'/%3E%3C/svg%3E")';
    return { hex: hex, h: h, s: s, vars: vars };
  }
  var customKeys = Object.keys(makeCustom('#14c8c8').vars);
  function setCustomVars(vars) {
    customKeys.forEach(function (k) { if (vars) root.style.setProperty(k, vars[k]); else root.style.removeProperty(k); });
  }
  var custom = makeCustom('#14c8c8');
  try {
    var savedHex = JSON.parse(localStorage.getItem('sp-custom')).hex;
    if (/^#[0-9a-f]{6}$/.test(savedHex)) custom = makeCustom(savedHex);
  } catch (e) {}

  // Custom portrait: the plain photo plus a map of where the studio light falls, tinted with the picked colour
  var photoParts = null, litHex = '', litCanvas = null;
  function pixels(src) {
    return new Promise(function (ok, fail) {
      var img = new Image();
      img.onload = function () {
        try {
          var cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
          var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
          ok(cx.getImageData(0, 0, cv.width, cv.height));
        } catch (e) { fail(e); }
      };
      img.onerror = fail; img.src = src;
    });
  }
  function lightPortrait() {
    var hex = custom.hex;
    if (litHex === hex) return Promise.resolve();
    if (!photoParts) photoParts = Promise.all([pixels('assets/img/sumit-portrait-neutral.webp'), pixels('assets/img/sumit-portrait-lightmap.webp')]);
    return photoParts.then(function (p) {
      if (custom.hex !== hex) return;
      var a = p[0].data, m = p[1].data, c = hslToRgb(custom.h, custom.s, 0.58), i, L;
      if (!litCanvas) {
        litCanvas = document.createElement('canvas');
        litCanvas.className = 'portrait__canvas'; litCanvas.setAttribute('aria-hidden', 'true');
        litCanvas.width = p[0].width; litCanvas.height = p[0].height;
      }
      var cx = litCanvas.getContext('2d'), out = cx.createImageData(litCanvas.width, litCanvas.height), o = out.data;
      for (i = 0; i < a.length; i += 4) {
        L = m[i] / 255 * 0.9;
        o[i] = a[i] * (1 - 0.75 * L) + c[0] * L * 0.85;
        o[i + 1] = a[i + 1] * (1 - 0.75 * L) + c[1] * L * 0.85;
        o[i + 2] = a[i + 2] * (1 - 0.75 * L) + c[2] * L * 0.85;
        o[i + 3] = a[i + 3];
      }
      cx.putImageData(out, 0, 0);
      litHex = hex;
      if (!litCanvas.parentNode) {
        var photo = document.querySelector('.portrait__img');
        photo.parentNode.insertBefore(litCanvas, photo.nextSibling);
        photo.parentNode.classList.add('is-lit');
      }
    }).catch(function () {}); // the plain photo stays in place
  }

  // Each theme has its own portrait light; have it ready before the circle opens
  var portraits = {};
  function loadPortrait(name) {
    if (name === 'custom') return lightPortrait();
    if (!portraits[name]) {
      var img = new Image();
      img.src = 'assets/img/sumit-portrait-' + (name === 'purple' ? 'cutout.webp' : name === 'red' ? 'red.webp' : name + '.webp?v=2');
      portraits[name] = img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    }
    return portraits[name];
  }
  themeBtns.forEach(function (btn) {
    var name = btn.getAttribute('data-set-theme');
    btn.addEventListener('pointerenter', function () { loadPortrait(name); });
    btn.addEventListener('focus', function () { loadPortrait(name); });
    btn.addEventListener('click', function () {
      var run = ++themeRun;
      try { localStorage.setItem('sp-theme', name); } catch (e) {}
      if (name === 'custom') { saveCustom(); togglePicker(picker.hidden); } else togglePicker(false);
      var wait = new Promise(function (done) { setTimeout(done, 700); }); // never hold the click up for a slow image
      Promise.race([loadPortrait(name), wait]).then(function () {
        if (run !== themeRun) return;
        if (name === currentTheme()) { root.classList.remove('theme-opening'); return; }
        if (reduceMotion || !document.startViewTransition) { applyTheme(name); return; }
        var r = btn.getBoundingClientRect();
        var x = r.left + r.width / 2, y = r.top + r.height / 2;
        var w = window.innerWidth, h = window.innerHeight;
        var far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
        root.style.setProperty('--vx', x + 'px');
        root.style.setProperty('--vy', y + 'px');
        root.style.setProperty('--vr', Math.ceil(far + Math.max(w, h) * 0.24) + 'px');
        root.classList.add('theme-opening');
        var vt = document.startViewTransition(function () { applyTheme(name); });
        var done = function () { if (run === themeRun) root.classList.remove('theme-opening'); };
        vt.finished.then(done, done);
        vt.ready.catch(function () {}); // a quick second click cancels the first animation
      });
    });
  });
  // Custom colour panel
  var picker = document.getElementById('theme-picker');
  var pickBtn = document.querySelector('[data-set-theme="custom"]');
  var pickHue = document.getElementById('pick-hue'), pickSat = document.getElementById('pick-sat'), pickHex = document.getElementById('pick-hex');
  var lightTimer = 0;
  function togglePicker(open) { picker.hidden = !open; pickBtn.setAttribute('aria-expanded', String(open)); }
  function saveCustom() { try { localStorage.setItem('sp-custom', JSON.stringify({ hex: custom.hex, vars: custom.vars })); } catch (e) {} }
  function showPick(h) {
    picker.style.setProperty('--pick', custom.hex);
    picker.style.setProperty('--pick-full', toHex(hslToRgb(h, 1, 0.55)));
  }
  function pick(hex) {
    custom = makeCustom(hex);
    saveCustom();
    if (currentTheme() === 'custom') { setCustomVars(custom.vars); markTheme(); }
    clearTimeout(lightTimer);
    lightTimer = setTimeout(lightPortrait, 40); // relight the photo as the slider slows down
  }
  function fromSliders() {
    pick(toHex(hslToRgb(+pickHue.value, pickSat.value / 100, 0.55)));
    pickHex.value = custom.hex; pickHex.removeAttribute('aria-invalid');
    showPick(+pickHue.value);
  }
  function syncSliders() { pickHue.value = custom.h; pickSat.value = Math.round(custom.s * 100); showPick(custom.h); }
  pickHue.addEventListener('input', fromSliders);
  pickSat.addEventListener('input', fromSliders);
  pickHex.addEventListener('input', function () {
    var v = pickHex.value.trim().toLowerCase().replace(/^#?/, '#');
    if (/^#[0-9a-f]{3}$/.test(v)) v = v.replace(/[0-9a-f]/g, '$&$&');
    var ok = /^#[0-9a-f]{6}$/.test(v);
    pickHex.setAttribute('aria-invalid', String(!ok));
    if (ok) { pick(v); syncSliders(); }
  });
  document.addEventListener('pointerdown', function (e) { if (!picker.hidden && !e.target.closest('.themes')) togglePicker(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !picker.hidden) { togglePicker(false); pickBtn.focus(); } });
  pickHex.value = custom.hex; syncSliders();
  if (currentTheme() === 'custom') { setCustomVars(custom.vars); lightPortrait(); }
  markTheme();

  /* ---------- Mobile nav toggle ---------- */
  var toggle = document.querySelector('.nav__toggle');
  var links = document.getElementById('nav-links');
  function closeMenu() {
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', 'false');
    links.classList.remove('is-open');
  }
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      links.classList.toggle('is-open', !open);
    });
    links.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  }

  var hasIO = 'IntersectionObserver' in window;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Opening intro: click to skip, then finish ---------- */
  var intro = document.querySelector('.intro');
  function endIntro() {
    if (!root.classList.contains('intro-on')) return;
    root.classList.remove('intro-on');
    if (intro) intro.classList.add('is-skipped');
  }
  if (intro && root.classList.contains('intro-on')) {
    intro.addEventListener('click', endIntro);
    document.addEventListener('keydown', endIntro, { once: true });
    setTimeout(endIntro, 2600); // matches the CSS timeline (+ margin)
  }

  /* ---------- Seamless marquee (clients strip) ---------- */
  function cloneItems(fromTrack, toTrack, hidden) {
    Array.prototype.forEach.call(fromTrack.children, function (li) {
      if (li.hasAttribute('data-clone')) return;
      var c = li.cloneNode(true);
      if (hidden) {
        c.setAttribute('data-clone', '');
        c.setAttribute('aria-hidden', 'true');
        c.querySelectorAll('a').forEach(function (a) { a.setAttribute('tabindex', '-1'); });
      }
      toTrack.appendChild(c);
    });
  }
  document.querySelectorAll('.marquee-group').forEach(function (group) {
    var main = group.querySelector('[data-marquee]');
    var mirror = group.querySelector('[data-marquee-mirror]');
    if (!main) return;
    var track = main.querySelector('.marquee__track');
    // Second row: same items, shifted order, so the two rows never line up
    if (mirror) {
      var mTrack = document.createElement('ul');
      mTrack.className = 'marquee__track';
      mTrack.setAttribute('role', 'presentation');
      var items = Array.prototype.slice.call(track.children);
      var shift = Math.ceil(items.length / 2);
      items.slice(shift).concat(items.slice(0, shift)).forEach(function (li) {
        var c = li.cloneNode(true);
        c.querySelectorAll('a').forEach(function (a) { a.setAttribute('tabindex', '-1'); });
        mTrack.appendChild(c);
      });
      mirror.appendChild(mTrack);
    }
    [main, mirror].forEach(function (m) {
      if (!m) return;
      var t = m.querySelector('.marquee__track');
      var isMirror = m === mirror;
      // Lay the row out on one line first so its real width can be measured
      m.classList.add('is-ready');
      // Repeat until one copy is wider than the screen, then duplicate once for the -50% loop
      var guard = 0;
      while (!reduceMotion && t.scrollWidth < window.innerWidth * 1.1 && guard++ < 6) cloneItems(t, t, true);
      if (isMirror) {
        Array.prototype.forEach.call(t.children, function (li) { li.setAttribute('data-clone', ''); });
      }
      var originals = Array.prototype.slice.call(t.children);
      originals.forEach(function (li) {
        var c = li.cloneNode(true);
        c.setAttribute('data-clone', '');
        c.setAttribute('aria-hidden', 'true');
        c.querySelectorAll('a').forEach(function (a) { a.setAttribute('tabindex', '-1'); });
        t.appendChild(c);
      });
      // Keep a steady speed (~60px/s) whatever the content width
      m.style.setProperty('--marquee-dur', Math.max(20, Math.round(t.scrollWidth / 2 / (m.classList.contains('marquee--slow') ? 45 : 60))) + 's');
      m.classList.add('is-ready');
    });
  });

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll('.reveal');
  // Stagger siblings inside grids for a nicer cascade
  document.querySelectorAll('.stats, .spec-pills, .work-grid, .packages, .contact-list').forEach(function (group) {
    Array.prototype.forEach.call(group.querySelectorAll(':scope > .reveal'), function (el, i) {
      el.style.setProperty('--delay', Math.min(i * 70, 420) + 'ms');
    });
  });

  // Hero pieces come in one after another
  Array.prototype.forEach.call(document.querySelectorAll('.hero .reveal'), function (el, i) {
    el.style.setProperty('--delay', (i * 110) + 'ms');
  });

  if (!hasIO || reduceMotion) {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { revealObs.observe(el); });
  }

  /* ---------- Animated stat counters ---------- */
  function runCounter(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
    if (isNaN(target)) return;
    if (reduceMotion) { el.textContent = target.toFixed(decimals); return; }
    var duration = 1400;
    var start = null;
    function frame(ts) {
      if (!start) start = ts;
      var t = Math.min(1, (ts - start) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (target * eased).toFixed(decimals);
      if (t < 1) window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  }
  var counters = document.querySelectorAll('[data-count]');
  if (hasIO) {
    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { runCounter(entry.target); countObs.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { countObs.observe(el); });
  }

  /* ---------- Active nav link while scrolling ---------- */
  var navLinks = document.querySelectorAll('.nav__link');
  var sections = document.querySelectorAll('[data-section]');
  function setActive(id) {
    navLinks.forEach(function (a) {
      var match = a.getAttribute('href') === '#' + id;
      a.classList.toggle('is-active', match);
      if (match) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  if (hasIO) {
    var sectionObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { sectionObs.observe(s); });
  }

  /* ---------- Work filters ---------- */
  var filters = document.querySelectorAll('.filter');
  var items = document.querySelectorAll('.work-item');
  var emptyMsg = document.querySelector('.work-empty');
  filters.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      filters.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      var shown = 0;
      items.forEach(function (item) {
        var cats = (item.getAttribute('data-category') || '').split(/\s+/);
        var visible = f === 'all' || cats.indexOf(f) !== -1;
        item.classList.toggle('is-hidden', !visible);
        if (visible) { shown++; item.classList.add('is-visible'); }
      });
      if (emptyMsg) emptyMsg.hidden = shown > 0;
    });
  });

  /* ---------- Video modal ---------- */
  var modal = document.querySelector('.modal');
  var player = document.querySelector('[data-player]');
  var modalTitle = document.getElementById('modal-title');
  var closeBtn = document.querySelector('.modal__close');
  var lastTrigger = null;

  // Turns a Vimeo / YouTube / file link into something playable
  function buildPlayer(url) {
    if (!url) return null;
    var m;
    if ((m = url.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([a-z0-9]+))?/i))) {
      var src = 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1&dnt=1' + (m[2] ? '&h=' + m[2] : '');
      return iframe(src);
    }
    if ((m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/i))) {
      return iframe('https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0');
    }
    if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)) {
      var v = document.createElement('video');
      v.src = url; v.controls = true; v.autoplay = true; v.playsInline = true;
      return v;
    }
    return iframe(url);
  }
  function iframe(src) {
    var f = document.createElement('iframe');
    f.src = src;
    f.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
    f.allowFullscreen = true;
    f.title = 'Video player';
    return f;
  }
  function placeholder() {
    var d = document.createElement('div');
    d.className = 'modal__placeholder';
    d.innerHTML = '<strong>Video coming soon</strong><span>This project is being added to the portfolio. Get in touch to see more samples of my work.</span>';
    return d;
  }

  // Thumbnails that fail to load (e.g. Drive thumbnail unavailable) fall back to a local placeholder
  document.querySelectorAll('img[data-fallback]').forEach(function (img) {
    function useFallback() {
      var fb = img.getAttribute('data-fallback');
      if (fb && img.getAttribute('src') !== fb) img.src = fb;
    }
    img.addEventListener('error', useFallback);
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) useFallback(); // already failed before JS ran
  });

  // Mark cards with no video yet
  document.querySelectorAll('.work-card').forEach(function (card) {
    if (!card.getAttribute('data-embed')) {
      var media = card.querySelector('.work-card__media');
      var badge = document.createElement('span');
      badge.className = 'work-card__soon';
      badge.textContent = 'Video coming soon';
      if (media) media.appendChild(badge);
    }
  });

  function openModal(card) {
    var url = card.getAttribute('data-embed');
    var title = card.getAttribute('data-title') || 'Preview';
    // Very old browsers without <dialog>: just follow the link
    if (!modal || typeof modal.showModal !== 'function') {
      if (url) window.open(url, '_blank', 'noopener');
      return;
    }
    lastTrigger = card;
    modalTitle.textContent = title;
    player.innerHTML = '';
    var el = buildPlayer(url) || placeholder();
    if (el.tagName === 'IFRAME' || el.tagName === 'VIDEO') {
      player.classList.add('is-loading');
      el.addEventListener(el.tagName === 'VIDEO' ? 'canplay' : 'load', function () { player.classList.remove('is-loading'); }, { once: true });
    }
    player.appendChild(el);
    modal.showModal();
    root.style.overflow = 'hidden';
    root.classList.add('modal-open');
  }
  function closeModal() { if (modal && modal.open) modal.close(); }

  // Warm up the player page as soon as someone shows interest in a card,
  // so it opens faster when they click.
  var warmed = {};
  function warm(card) {
    var url = card.getAttribute('data-embed');
    if (!url || warmed[url] || !/^https?:/.test(url)) return;
    warmed[url] = true;
    var l = document.createElement('link');
    l.rel = 'prefetch'; l.href = url; l.as = 'document';
    document.head.appendChild(l);
  }
  document.querySelectorAll('.work-card, [data-play]').forEach(function (card) {
    card.addEventListener('click', function (e) { e.preventDefault(); openModal(card); });
    card.addEventListener('pointerenter', function () { warm(card); });
    card.addEventListener('focus', function () { warm(card); });
    card.addEventListener('touchstart', function () { warm(card); }, { passive: true });
  });
  if (modal) {
    closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); }); // backdrop click
    modal.addEventListener('close', function () {
      player.innerHTML = ''; // stops playback
      player.classList.remove('is-loading');
      root.style.overflow = '';
      root.classList.remove('modal-open');
      if (lastTrigger) lastTrigger.focus();
    });
  }

  /* ---------- Package "Enquire" pre-selects project type ---------- */
  var typeSelect = document.getElementById('f-type');
  document.querySelectorAll('[data-package]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (typeSelect) typeSelect.value = btn.getAttribute('data-package');
    });
  });

  /* ---------- Contact form ---------- */
  var form = document.querySelector('.contact-form');
  if (form) {
    var status = form.querySelector('.form-status');
    var submitBtn = form.querySelector('[type="submit"]');
    var CONTACT_EMAIL = 'sumit2004paramanik@gmail.com';

    function setStatus(msg, type) {
      status.textContent = msg;
      status.classList.remove('is-error', 'is-success');
      if (type) status.classList.add('is-' + type);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      // Simple validation
      var valid = true;
      form.querySelectorAll('[required]').forEach(function (input) {
        var ok = input.value.trim() !== '' && (input.type !== 'email' || /\S+@\S+\.\S+/.test(input.value));
        input.closest('.field').classList.toggle('has-error', !ok);
        if (!ok) valid = false;
      });
      if (!valid) { setStatus('Please fill in your name, a valid email and project details.', 'error'); return; }
      if (form.querySelector('.hp').value) return; // bot

      var data = {};
      new FormData(form).forEach(function (value, key) { data[key] = value; });
      data.subject = 'Project enquiry — ' + data.project_type + ' — ' + data.name;
      data.from_name = 'Portfolio website';
      data.replyto = data.email;

      submitBtn.disabled = true;
      setStatus('Sending…');
      fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data)
      })
        .then(function (res) {
          if (!res.ok) throw new Error('Request failed: ' + res.status);
          return res.json();
        })
        .then(function (result) {
          if (String(result.success) !== 'true') throw new Error(result.message || 'Not sent');
          form.reset();
          setStatus('Thanks! Your enquiry was sent — I\'ll reply soon.', 'success');
        })
        .catch(function (err) {
          console.error('Enquiry form:', err);
          setStatus('Something went wrong. Please email ' + CONTACT_EMAIL + ' directly.', 'error');
        })
        .then(function () { submitBtn.disabled = false; });
    });

    form.querySelectorAll('input, textarea').forEach(function (input) {
      input.addEventListener('input', function () {
        var f = input.closest('.field');
        if (f) f.classList.remove('has-error');
      });
    });
  }

  /* =========================================================
     Motion layer: cursor, ripple, magnetic buttons, tilt cards
     ========================================================= */

  /* ---------- Click ripple ---------- */
  document.addEventListener('pointerdown', function (e) {
    var t = e.target.closest('.btn, .filter, .nav__link, .social');
    if (!t || reduceMotion) return;
    var r = t.getBoundingClientRect();
    var size = Math.max(r.width, r.height) * 2.2;
    var s = document.createElement('span');
    s.className = 'ripple';
    s.style.width = s.style.height = size + 'px';
    s.style.left = (e.clientX - r.left - size / 2) + 'px';
    s.style.top = (e.clientY - r.top - size / 2) + 'px';
    t.appendChild(s);
    setTimeout(function () { s.remove(); }, 650);
  });

  if (finePointer && !reduceMotion) {
    /* ---------- Custom cursor: dot follows instantly, ring eases behind ---------- */
    var cursor = document.querySelector('.cursor');
    if (cursor) {
      var dot = cursor.querySelector('.cursor__dot');
      var ring = cursor.querySelector('.cursor__ring');
      var mx = -100, my = -100, rx = -100, ry = -100;
      root.classList.add('has-cursor');
      document.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        mx = e.clientX; my = e.clientY;
        dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
        cursor.classList.remove('is-hidden');
        var t = e.target;
        var onCard = t.closest && t.closest('.work-card');
        cursor.classList.toggle('is-play', !!onCard);
        cursor.classList.toggle('is-hover', !onCard && !!(t.closest && t.closest('a, button, .filter, .spec-pill, label, summary')));
        cursor.classList.toggle('is-text', !!(t.closest && t.closest('input, textarea, select')));
      }, { passive: true });
      document.addEventListener('pointerdown', function () { cursor.classList.add('is-down'); });
      document.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); });
      document.documentElement.addEventListener('mouseleave', function () { cursor.classList.add('is-hidden'); });
      (function loop() {
        rx += (mx - rx) * 0.2; ry += (my - ry) * 0.2;
        ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
        window.requestAnimationFrame(loop);
      })();
    }

    /* ---------- Magnetic buttons ---------- */
    document.querySelectorAll('.btn, .nav__link--cta, .social, .filter').forEach(function (el) {
      var x = 0, y = 0, tx = 0, ty = 0, raf = 0, last = 0;
      function step(now) {
        // Same speed on 60Hz and 144Hz screens
        var k = 1 - Math.exp(-Math.min(now - last, 50) / 90);
        last = now;
        x += (tx - x) * k; y += (ty - y) * k;
        if (Math.abs(tx - x) < 0.05 && Math.abs(ty - y) < 0.05) {
          x = tx; y = ty; raf = 0;
          if (!x && !y) { // back at rest
            el.style.transform = '';
            el.classList.remove('is-magnetic');
            return;
          }
        } else {
          raf = window.requestAnimationFrame(step);
        }
        el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
      }
      function start() {
        if (raf) return;
        last = performance.now();
        raf = window.requestAnimationFrame(step);
      }
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        el.classList.add('is-magnetic');
        // Measure from the button's resting place, not where the pull has moved it (that feedback causes jitter)
        var r = el.getBoundingClientRect();
        var px = (e.clientX - (r.left - x + r.width / 2)) / (r.width / 2);
        var py = (e.clientY - (r.top - y + r.height / 2)) / (r.height / 2);
        tx = Math.max(-1, Math.min(1, px)) * Math.min(12, r.width * 0.09);
        ty = Math.max(-1, Math.min(1, py)) * Math.min(8, r.height * 0.15);
        start();
      });
      el.addEventListener('pointerleave', function () { tx = 0; ty = 0; start(); });
    });

    /* ---------- Tilt + spotlight cards ---------- */
    document.querySelectorAll('.work-card, .package, .stat, .panel').forEach(function (el) {
      el.classList.add('tilt');
      var lift = el.classList.contains('stat') || el.classList.contains('panel') ? 0 : -4;
      var max = el.classList.contains('panel') ? 2.5 : 6;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        if (e.target.closest('.btn')) return; // hold the card still while a button inside it is being pulled
        el.classList.add('is-tilting');
        el.style.transform = 'perspective(900px) rotateX(' + ((0.5 - py) * max).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * max).toFixed(2) + 'deg) translateY(' + lift + 'px)';
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('is-tilting');
        el.style.transform = '';
      });
    });
  }
})();
