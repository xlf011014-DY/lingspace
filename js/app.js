/* ============================================================
   app.js — 交互：外观、滚动、搜索、案例详情、菜单、复制
   ============================================================ */
(function () {
  'use strict';

  var MS = window.MotionSpring;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = window.Render.esc;

  var P = window.SITE;
  window.Render.render(P);

  var body = document.body;
  var root = document.documentElement;
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  var state = {
    modePref: root.dataset.modePref || 'dark',   /* 翎空间默认暗色：宇宙基调 */
    reduce: root.classList.contains('reduce-motion')
  };

  function resolveMode() {
    return state.modePref === 'auto' ? (systemDark.matches ? 'dark' : 'light') : state.modePref;
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

  /* ---------------- 外观 ---------------- */
  /* 启动即落一次主题：否则 body 没有 data-mode，会停在浅色 */
  body.dataset.mode = resolveMode();

  function setMode(pref, evt) {
    var prev = body.dataset.mode;
    state.modePref = pref;
    var next = resolveMode();
    store('site-mode', pref);
    root.dataset.modePref = pref;

    function apply() {
      body.dataset.mode = next;
      var meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
      meta.setAttribute('content', next === 'dark' ? '#0F0F0E' : ((P.meta.theme && P.meta.theme.paper) || '#F4F3EF'));
    }

    if (prev === next) {
      apply();
      toast(pref === 'auto' ? '外观：跟随系统' : pref === 'dark' ? '外观：深色' : '外观：浅色');
      return;
    }

    var ok = evt && document.startViewTransition && !state.reduce && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ok) {
      root.style.setProperty('--vt-x', (evt.clientX || innerWidth - 40) + 'px');
      root.style.setProperty('--vt-y', (evt.clientY || 40) + 'px');
      root.classList.add('theme-vt');
      var vt = document.startViewTransition(apply);
      vt.finished.finally(function () { root.classList.remove('theme-vt'); });
    } else {
      apply();
    }
    toast(pref === 'auto' ? '外观：跟随系统' : pref === 'dark' ? '外观：深色' : '外观：浅色');
  }

  $('#btn-appearance').addEventListener('click', function (e) {
    var order = ['auto', 'light', 'dark'];
    setMode(order[(order.indexOf(state.modePref) + 1) % 3], e);
  });
  systemDark.addEventListener('change', function () {
    if (state.modePref === 'auto') body.dataset.mode = systemDark.matches ? 'dark' : 'light';
  });

  /* ---------------- 分区明暗：导航跟着反转 ---------------- */
  (function () {
    var LIGHT = { about: 1, method: 1, services: 1, process: 1, pricing: 1, contact: 1 };
    var probeY = 92;
    var raf = 0;
    function check() {
      raf = 0;
      var light = false;
      for (var id in LIGHT) {
        var el = document.getElementById(id);
        if (!el) continue;
        var r = el.getBoundingClientRect();
        if (r.top <= probeY && r.bottom > probeY) { light = true; break; }
      }
      body.classList.toggle('on-light', light);
    }
    window.addEventListener('scroll', function () {
      if (!raf) raf = requestAnimationFrame(check);
    }, { passive: true });
    window.addEventListener('resize', check);
    check();
  })();

  /* ---------------- toast ---------------- */
  var toastEl = $('#toast');
  var toastTimer = 0;
  function toast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, ms || 2000);
  }

  /* ---------------- 展厅 ---------------- */
  var galleryEl = document.getElementById('cases');
  var sceneEl = document.getElementById('gallery-scene');
  var frameEls = sceneEl ? $$('.frame', sceneEl) : [];
  var galleryIdxEl = document.getElementById('gallery-idx');
  var galleryTicks = $$('.gallery__ticks i');
  var galleryOff = false;
  var frameBase = 0;

  if (galleryEl && frameEls.length) {
    if (state.reduce || !('requestAnimationFrame' in window)) {
      galleryEl.classList.add('is-static');
      galleryOff = true;
    } else {
      frameEls.forEach(function (el) { el.style.opacity = '0'; });
    }
  }

  function layoutGallery() {
    if (!galleryEl || !frameEls.length) return;
    if (galleryEl.classList.contains('is-3d')) return;
    var n = frameEls.length;
    var vh = innerHeight;
    var vw = innerWidth;
    var rect = galleryEl.getBoundingClientRect();
    var range = galleryEl.offsetHeight - vh;
    var p = range > 0 ? Math.min(1, Math.max(0, -rect.top / range)) : 0;
    var cam = p * (n - 1);

    if (!frameBase) frameBase = frameEls[0].offsetWidth || 300;
    var wall = vw * 0.285;

    frameEls.forEach(function (el, i) {
      var depth = (i - cam) + 0.95;
      var k = Math.min((1 / depth) * 1.05, 2.2);
      var side = i % 2 ? 1 : -1;
      var x = side * wall * k;
      var op;
      if (depth < 0.78) op = Math.max(0, (depth - 0.38) / 0.4);
      else if (depth > 3.4) op = Math.max(0, 1 - (depth - 3.4) * 0.5);
      else op = 1;

      var ry = side * -6;
      el.style.transform = 'translate(-50%,-50%) translate3d(' +
        x.toFixed(2) + 'px,0,0) scale(' + k.toFixed(4) + ') rotateY(' + ry + 'deg)';
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(300 - Math.round(depth * 60));
      el.style.filter = depth > 2.9 ? 'blur(' + Math.min((depth - 2.9) * 1.1, 2.2).toFixed(2) + 'px)' : 'none';
      el.style.pointerEvents = (depth > 0.3 && depth < 3.4) ? 'auto' : 'none';
      el.classList.toggle('is-focus', depth < 1.18);
    });

    if (galleryIdxEl) {
      var idx = Math.min(Math.max(Math.round(cam) + 1, 1), n);
      galleryIdxEl.textContent = String(idx).padStart(2, '0');
    }
    if (galleryTicks.length) {
      galleryTicks.forEach(function (t, i) {
        var f = Math.min(1, Math.max(0, cam - i));
        t.style.setProperty('--fill', f.toFixed(3));
      });
    }
  }

  function gotoFrame(i) {
    if (!galleryEl || !frameEls.length) return;
    var n = frameEls.length;
    var vh = innerHeight;
    var range = galleryEl.offsetHeight - vh;
    var top = galleryEl.getBoundingClientRect().top + window.scrollY;
    var target = top + (n > 1 ? (i / (n - 1)) : 0) * range;
    window.scrollTo({ top: target, behavior: state.reduce ? 'auto' : 'smooth' });
  }

  function currentFrame() {
    var n = frameEls.length;
    if (n < 2 || !galleryEl) return 0;
    var vh = innerHeight;
    var range = galleryEl.offsetHeight - vh;
    var p = range > 0 ? Math.min(1, Math.max(0, -galleryEl.getBoundingClientRect().top / range)) : 0;
    return Math.round(p * (n - 1));
  }

  /* ---------------- 滚动 ---------------- */
  var nav = $('#nav');
  var progressBar = $('#progress-bar');
  var ticking = false;
  var lastY = 0;

  function onScroll() {
    lastY = window.scrollY || 0;
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      nav.classList.toggle('is-compact', lastY > 40);
      var max = document.documentElement.scrollHeight - innerHeight;
      progressBar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, lastY / max) : 0).toFixed(4) + ')';
      if (!galleryOff) layoutGallery();
      spy();
    });
  }
  addEventListener('scroll', onScroll, { passive: true });

  var sections = ['cases', 'about', 'services', 'why', 'pricing', 'process', 'contact'].map(function (id) {
    return { id: id, el: document.getElementById(id) };
  }).filter(function (s) { return s.el; });

  var spyRaf = 0;
  function spy() {
    if (spyRaf) return;
    spyRaf = requestAnimationFrame(function () {
      spyRaf = 0;
      var line = nav.offsetHeight + 140;
      var current = '';
      sections.forEach(function (s) {
        var r = s.el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) current = s.id;
      });
      $$('.nav__link').forEach(function (a) {
        a.classList.toggle('is-active', a.dataset.spy === current);
        if (a.dataset.spy === current) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }

  /* ---------------- reveal ---------------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });

  function observeReveals() {
    $$('.reveal').forEach(function (el) {
      io.observe(el);
    });
    $$('.section__head, .section__intro').forEach(function (el) {
      if (!el.classList.contains('reveal')) el.classList.add('reveal');
      io.observe(el);
    });
  }

  /* ---------------- hero 入场 + 数字 ---------------- */
  function heroIntro() {
    var title = $('.hero__title');
    if (title) requestAnimationFrame(function () { requestAnimationFrame(function () { title.classList.add('is-ready'); }); });
    $$('[data-count]').forEach(countUp);
  }

  function countUp(el) {
    var target = el.dataset.count;
    var numeric = parseFloat(String(target).replace(/[^\d.]/g, ''));
    if (!isFinite(numeric) || numeric === 0 || state.reduce) { el.textContent = target; return; }
    // 先显示正确值：没滚动到、没 JS 时也不会是 0
    el.textContent = target;
    var pad = /^0\d/.test(String(target)) ? String(target).length : 0;
    var started = false;
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || started) return;
        started = true;
        io2.disconnect();
        var t0 = performance.now();
        function tick(now) {
          var p = Math.min(1, (now - t0) / 900);
          var e = 1 - Math.pow(1 - p, 4);
          var v = Math.round(numeric * e);
          el.textContent = pad ? String(v).padStart(pad, '0') : String(v);
          if (p < 1) requestAnimationFrame(tick); else el.textContent = target;
        }
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.4 });
    io2.observe(el);
  }

  /* ---------------- 搜索 ---------------- */
  var searchDlg = $('#search-dialog');
  var searchInput = $('#search-input');
  var searchResults = $('#search-results');
  var searchMeta = $('#search-meta');
  var index = [];
  var activeIdx = -1;
  var current = [];

  function buildIndex() {
    index = [];
    (P.cases.items || []).forEach(function (it) {
      index.push({
        group: '案例', no: it.no, title: it.title,
        sub: [it.industry, it.year, it.client].filter(Boolean).join(' · '),
        hay: [it.title, it.en, it.industry, it.client, it.year, it.summary, (it.body || []).join(' ')].join(' ').toLowerCase(),
        action: function () { openCase(it.id); }
      });
    });
    index.push({
      group: '页面', no: '¥', title: '价格',
      sub: '¥' + P.pricing.base + ' 起 · ' + (P.pricing.note || ''),
      hay: ['价格', '多少钱', '报价', 'pricing', P.pricing.lead, (P.pricing.includes || []).join(' '), (P.pricing.addons || []).map(function (a) { return a.label + a.price; }).join(' ')].join(' ').toLowerCase(),
      action: function () { jump('#pricing'); }
    });
    index.push({
      group: '页面', no: '04', title: '流程',
      sub: (P.process.items || []).map(function (s) { return s.title; }).join(' → '),
      hay: ['流程', '怎么做', '多久', 'process', (P.process.items || []).map(function (s) { return s.title + s.text + s.time; }).join(' ')].join(' ').toLowerCase(),
      action: function () { jump('#process'); }
    });
    index.push({
      group: '页面', no: 'AB', title: '关于',
      sub: '一个人做，从结构到动效',
      hay: ['关于', 'about', (P.about.paragraphs || []).join(' '), (P.about.guarantees || []).map(function (g) { return g.k + g.v; }).join(' ')].join(' ').toLowerCase(),
      action: function () { jump('#about'); }
    });
    index.push({
      group: '页面', no: 'WX', title: '联系',
      sub: '微信 ' + P.contact.wechat,
      hay: ['联系', '微信', 'contact', P.contact.text, P.contact.wechat, P.contact.note].join(' ').toLowerCase(),
      action: function () { jump('#contact'); }
    });
  }

  var GROUP_ORDER = { '案例': 0, '页面': 1 };

  function renderResults(list) {
    activeIdx = list.length ? 0 : -1;
    if (!list.length) {
      searchResults.innerHTML = '<li class="search__empty">没有找到。试试「茶」「品牌」「价格」。</li>';
      searchMeta.textContent = '0 个结果';
      return;
    }
    var html = '';
    var group = '';
    list.forEach(function (r, i) {
      if (r.group !== group) {
        group = r.group;
        html += '<li class="search__group" role="presentation">' + esc(group) + '</li>';
      }
      html += '<li role="presentation"><button class="search__item' + (i === 0 ? ' is-active' : '') + '" role="option" aria-selected="' + (i === 0) + '" data-idx="' + i + '">' +
        '<span class="search__no">' + esc(r.no) + '</span>' +
        '<span class="search__text"><span class="search__title">' + esc(r.title) + '</span><span class="search__sub">' + esc(r.sub) + '</span></span>' +
        '<span class="search__go" aria-hidden="true">↵</span></button></li>';
    });
    searchResults.innerHTML = html;
    searchMeta.textContent = list.length + ' 个结果';
    $$('.search__item', searchResults).forEach(function (btn) {
      btn.addEventListener('click', function () { exec(Number(btn.dataset.idx)); });
      btn.addEventListener('pointermove', function () { setActive(Number(btn.dataset.idx)); });
    });
  }

  function runSearch() {
    var q = searchInput.value.trim().toLowerCase();
    if (!q) { current = []; renderDefault(); return; }
    var terms = q.split(/\s+/).filter(Boolean);
    current = index.map(function (r) {
      var score = 0;
      terms.forEach(function (t) {
        if (r.title.toLowerCase().indexOf(t) === 0) score += 6;
        else if (r.title.toLowerCase().indexOf(t) > -1) score += 4;
        else if (r.sub.toLowerCase().indexOf(t) > -1) score += 2;
        else if (r.hay.indexOf(t) > -1) score += 1;
        else score -= 100;
      });
      return { r: r, score: score };
    }).filter(function (x) { return x.score > 0; })
      .sort(function (a, b) {
        var ga = GROUP_ORDER[a.r.group] == null ? 9 : GROUP_ORDER[a.r.group];
        var gb = GROUP_ORDER[b.r.group] == null ? 9 : GROUP_ORDER[b.r.group];
        return ga - gb || b.score - a.score;
      })
      .map(function (x) { return x.r; });
    renderResults(current);
  }

  function renderDefault() {
    var picks = index.filter(function (r) { return r.group === '案例'; });
    var html = '<li class="search__group" role="presentation">案例</li>';
    picks.forEach(function (r, i) {
      html += '<li role="presentation"><button class="search__item' + (i === 0 ? ' is-active' : '') + '" role="option" data-idx="' + i + '">' +
        '<span class="search__no">' + esc(r.no) + '</span>' +
        '<span class="search__text"><span class="search__title">' + esc(r.title) + '</span><span class="search__sub">' + esc(r.sub) + '</span></span>' +
        '<span class="search__go" aria-hidden="true">↵</span></button></li>';
    });
    searchResults.innerHTML = html;
    searchMeta.textContent = '输入关键词开始 · 或直接选一个案例';
    activeIdx = -1;
    current = [];
    $$('.search__item', searchResults).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var r = picks[Number(btn.dataset.idx)];
        if (r) { closeSearch(); r.action(); }
      });
      btn.addEventListener('pointermove', function () { setActive(Number(btn.dataset.idx)); });
    });
  }

  function setActive(i) {
    activeIdx = i;
    $$('.search__item', searchResults).forEach(function (btn) {
      var on = Number(btn.dataset.idx) === i;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) btn.scrollIntoView({ block: 'nearest' });
    });
  }

  function exec(i) {
    var r = current[i];
    if (!r) return;
    closeSearch();
    setTimeout(function () { r.action(); }, 40);
  }

  function openSearch() {
    if (searchDlg.open) return;
    searchInput.value = '';
    current = [];
    renderDefault();
    searchDlg.showModal();
    requestAnimationFrame(function () { searchInput.focus(); });
    document.body.classList.add('is-locked');
  }
  function closeSearch() {
    if (!searchDlg.open) return;
    searchDlg.close();
    document.body.classList.remove('is-locked');
  }

  $('#btn-search').addEventListener('click', openSearch);
  searchInput.addEventListener('input', function () {
    if (!searchInput.value.trim()) { current = []; renderDefault(); return; }
    runSearch();
  });
  searchDlg.addEventListener('click', function (e) { if (e.target === searchDlg) closeSearch(); });
  searchDlg.addEventListener('close', function () { document.body.classList.remove('is-locked'); });

  searchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); closeSearch(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!current.length) return;
      var n = current.length;
      setActive(e.key === 'ArrowDown' ? (activeIdx + 1) % n : (activeIdx - 1 + n) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx > -1 && current[activeIdx]) exec(activeIdx);
    }
  });

  addEventListener('keydown', function (e) {
    var mod = e.metaKey || e.ctrlKey;
    if (mod && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (searchDlg.open) closeSearch(); else openSearch();
    }
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName) && !searchDlg.open) {
      e.preventDefault();
      openSearch();
    }
    if (e.key === 'Escape') {
      if (searchDlg.open) closeSearch();
      else if (menuDlg.open) closeMenu();
      else if (detailDlg.open) closeDetail();
    }
    if (!searchDlg.open && !detailDlg.open && !menuDlg.open && frameEls.length > 1) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        gotoFrame(Math.min(currentFrame() + 1, frameEls.length - 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        gotoFrame(Math.max(currentFrame() - 1, 0));
      }
    }
  });

  /* ---------------- 案例详情 ---------------- */
  var detailDlg = $('#detail-dialog');
  var detailPanel = $('#detail-panel');

  function openCase(id) {
    var it = (P.cases.items || []).filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    detailPanel.innerHTML = window.Render.detailHTML(it);
    detailDlg.showModal();
    document.body.classList.add('is-locked');
    $$('[data-close]', detailPanel).forEach(function (b) {
      b.addEventListener('click', function () {
        var back = b.hasAttribute('data-back');
        closeDetail();
        if (back) {
          setTimeout(function () {
            var g = document.getElementById('cases');
            if (!g) return;
            var top = g.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({ top: top, behavior: state.reduce ? 'auto' : 'smooth' });
            setTimeout(layoutGallery, 500);
          }, 160);
        }
      });
    });
    detailPanel.scrollTop = 0;
  }
  function closeDetail() {
    if (!detailDlg.open) return;
    detailDlg.close();
    document.body.classList.remove('is-locked');
    document.dispatchEvent(new CustomEvent('ling:close-case'));
    if (window.Dissolve) {
      Dissolve.reveal({ color: '#F7F4ED', duration: 420 });
    }
  }
  detailDlg.addEventListener('click', function (e) { if (e.target === detailDlg) closeDetail(); });
  detailDlg.addEventListener('close', function () { document.body.classList.remove('is-locked'); });

  document.addEventListener('ling:open-case', function (e) {
    if (e.detail && e.detail.id) openCase(e.detail.id);
  });

  /* 走进展厅：像素溶解盖住后直接落位，再散开 */
  var exploreBtn = document.querySelector('.btn--explore');
  if (exploreBtn && window.Dissolve) {
    exploreBtn.addEventListener('click', function (e) {
      e.preventDefault();
      var r = exploreBtn.getBoundingClientRect();
      Dissolve.run({
        color: '#F7F4ED',
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        duration: 520,
        onMid: function () {
          var c = document.getElementById('cases');
          if (!c) return;
          var html = document.documentElement;
          var prev = html.style.scrollBehavior;
          html.style.scrollBehavior = 'auto';
          window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY);
          html.style.scrollBehavior = prev;
          if (window.__gallery3d && window.__gallery3d.state) {
            window.__gallery3d.state.progress = 0;
            window.__gallery3d.state.target = 0;
          }
        }
      });
    });
  }

  /* 展厅箭头：一步一步走 */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-gallery-step]');
    if (!btn) return;
    var dir = Number(btn.getAttribute('data-gallery-step'));
    var sec = document.getElementById('cases');
    if (!sec) return;
    var range = sec.offsetHeight - window.innerHeight;
    /* 一个箭头 = 走一幅画（一圈 12 屏 / 60 个位） */
    window.scrollBy({ top: dir * (range / 60) * 1.6, behavior: 'smooth' });
  });

  document.addEventListener('ling:goto-contact', function () {
    var c = document.getElementById('contact');
    if (!c) return;
    c.scrollIntoView({ behavior: state.reduce ? 'auto' : 'smooth', block: 'start' });
  });

  document.addEventListener('click', function (e) {
    var open = e.target.closest('[data-open-case]');
    if (open) { e.preventDefault(); openCase(open.dataset.openCase); return; }
    var cw = e.target.closest('[data-copy]');
    if (cw) { e.preventDefault(); copyText(cw.dataset.copy, cw.dataset.label, cw); }
  });

  function copyText(text, label, btn) {
    function done() {
      if (btn) {
        btn.classList.add('is-copied');
        var hint = btn.querySelector('.contact__hint');
        if (hint) {
          var old = hint.textContent;
          hint.textContent = '已复制';
          setTimeout(function () { hint.textContent = old; btn.classList.remove('is-copied'); }, 1600);
        }
      }
      toast((label || '内容') + '已复制');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请手动选择'); }
    document.body.removeChild(ta);
  }

  /* ---------------- 移动端菜单 ---------------- */
  var menuDlg = $('#menu-dialog');
  var menuBtn = $('#btn-menu');

  function openMenu() {
    if (menuDlg.open) return;
    menuDlg.showModal();
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-locked');
  }
  function closeMenu() {
    if (!menuDlg.open) return;
    menuDlg.close();
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
  }
  menuBtn.addEventListener('click', openMenu);
  menuDlg.addEventListener('click', function (e) {
    var close = e.target.closest('[data-close]');
    if (close) { e.preventDefault(); closeMenu(); return; }
    var link = e.target.closest('a[href^="#"]');
    if (link) { closeMenu(); return; }
    var copy = e.target.closest('[data-copy]');
    if (copy) { e.preventDefault(); copyText(copy.dataset.copy, copy.dataset.label, copy); return; }
    if (e.target === menuDlg) closeMenu();
  });
  menuDlg.addEventListener('close', function () {
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
  });

  function jump(sel) {
    var el = document.querySelector(sel);
    if (!el) return;
    el.scrollIntoView({ behavior: state.reduce ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------------- 磁吸主按钮 ---------------- */
  (function magnetic() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || state.reduce) return;
    $$('.btn--primary').forEach(function (btn) {
      var sx = MS.spring(0, { response: .38, damping: 1 });
      var sy = MS.spring(0, { response: .38, damping: 1 });
      sy.onUpdate(function () { btn.style.translate = sx.value.toFixed(2) + 'px ' + sy.value.toFixed(2) + 'px'; });
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        sx.to((e.clientX - (r.left + r.width / 2)) * .14);
        sy.to((e.clientY - (r.top + r.height / 2)) * .2);
      });
      btn.addEventListener('pointerleave', function () { sx.to(0); sy.to(0); });
    });
  })();

  /* ---------------- 卡片光斑跟随 ---------------- */
  (function spotlight() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    $$('.case').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    });
  })();

  /* ---------------- 初始化 ---------------- */
  buildIndex();
  observeReveals();
  heroIntro();
  layoutGallery();
  onScroll();
  spy();

  addEventListener('load', function () { frameBase = 0; layoutGallery(); });
  addEventListener('resize', function () { frameBase = 0; layoutGallery(); });

  (function initMeta() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.setAttribute('content', body.dataset.mode === 'dark' ? '#0F0F0E' : (P.meta.theme && P.meta.theme.paper) || '#F4F3EF');
  })();

  [searchDlg, detailDlg, menuDlg].forEach(function (d) {
    d.addEventListener('cancel', function () { document.body.classList.remove('is-locked'); });
  });
})();
