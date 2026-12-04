/* ============================================================
   render.js — 把 site-data.js 变成页面
   ============================================================ */
(function (global) {
  'use strict';

  var esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  var raw = function (s) { return String(s == null ? '' : s); };
  var $ = function (s, c) { return (c || document).querySelector(s); };

  var MARKS = {
    wing: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M20.4 3.6c-2.6 0-6.8.7-9.9 3.6-2.4 2.3-3.2 5.2-3.8 9.6 4.4-.6 7.3-1.4 9.6-3.8 2.9-3.1 3.6-7 3.6-9.6z" fill="currentColor" opacity=".92"/><path d="M6.4 17.6 17.6 6.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".55"/></svg>',
    dot: '<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="6.5" fill="currentColor"/></svg>'
  };

  function applyTheme(meta) {
    var t = meta.theme || {};
    var root = document.documentElement;
    if (t.paper) root.style.setProperty('--paper', t.paper);
    if (t.ink) root.style.setProperty('--ink', t.ink);
    if (t.accent) root.style.setProperty('--accent', t.accent);
    if (t.accentSoft) root.style.setProperty('--accent-soft', t.accentSoft);
    if (t.accentWarm) root.style.setProperty('--accent-warm', t.accentWarm);

    document.title = meta.title || meta.name || '网站';
    var d = document.querySelector('meta[name="description"]');
    if (d && meta.description) d.setAttribute('content', meta.description);
    if (meta.lang) document.documentElement.lang = meta.lang;

    var icon = document.querySelector('link[rel="icon"]');
    if (icon && t.accent) {
      var svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>" +
        "<rect width='64' height='64' rx='14' fill='" + t.accent + "'/>" +
        "<path d='M14 46c13 0 22-8 28-20M14 46c4-11 11-18 22-21M25 46c3-8 8-13 15-16' fill='none' stroke='" + (t.paper || '#fff') + "' stroke-width='3' stroke-linecap='round'/></svg>";
      icon.setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent(svg));
    }

    var brand = document.getElementById('brand-mark');
    if (brand) brand.innerHTML = MARKS[(meta.logo && meta.logo.mark) || 'dot'] || MARKS.dot;
    var bt = document.getElementById('brand-text');
    if (bt) bt.textContent = (meta.logo && meta.logo.text) || meta.name || '';
  }

  /* ---------------- 设备框 ---------------- */
  function desktopFrame(src, url, alt) {
    return '<div class="device device--desktop">' +
      '<div class="device__bar"><i></i><i></i><i></i><span class="device__url">' + esc(url || '') + '</span></div>' +
      '<div class="device__screen"><img src="' + esc(src) + '" alt="' + esc(alt || '') + '" loading="lazy" decoding="async"></div>' +
    '</div>';
  }
  function phoneFrame(src, alt) {
    return '<div class="device device--phone">' +
      '<div class="device__notch"></div>' +
      '<div class="device__screen"><img src="' + esc(src) + '" alt="' + esc(alt || '') + '" loading="lazy" decoding="async"></div>' +
    '</div>';
  }

  /* ---------------- hero ---------------- */
  function renderHero(p) {
    var h = p.hero || {};
    var lines = (h.slogan || []).map(function (line, i) {
      return '<span class="hero__line" style="--i:' + i + '"><span>' + raw(line) + '</span></span>';
    }).join('');
    var body = (h.body || []).map(function (t) {
      return '<p>' + raw(t) + '</p>';
    }).join('');
    var side = (h.side || []).map(function (t) {
      return '<span>' + esc(t) + '</span>';
    }).join('');

    var sec = document.getElementById('top');
    sec.innerHTML =
      '<div class="hero__bg" aria-hidden="true">' +
        '<video class="hero__bg-video" autoplay muted loop playsinline preload="metadata">' +
          '<source src="assets/hero-bg.mp4" type="video/mp4">' +
        '</video>' +
      '</div>' +
      '<div class="hero__inner container">' +
        '<p class="eyebrow reveal">' + esc(h.eyebrow || '') + '</p>' +
        '<h1 class="hero__title hero__title--slogan">' + lines + '</h1>' +
        '<p class="hero__thesis reveal" data-delay="1">' + raw(h.thesis || '') + '</p>' +
        '<div class="hero__body reveal" data-delay="2">' + body + '</div>' +
        '<div class="hero__actions reveal" data-delay="3">' +
          (h.primary ? '<a class="btn btn--primary btn--explore" href="' + esc(h.primary.href) + '">' +
            '<span class="btn__label">' + esc(h.primary.label) + '</span>' +
            (h.primary.en ? '<span class="btn__en">' + esc(h.primary.en) + '</span>' : '') +
            '<span aria-hidden="true" class="btn__arrow">↓</span></a>' : '') +
          (h.secondary ? '<a class="btn btn--ghost" href="' + esc(h.secondary.href) + '">' +
            '<span class="btn__label">' + esc(h.secondary.label) + '</span>' +
            (h.secondary.en ? '<span class="btn__en">' + esc(h.secondary.en) + '</span>' : '') +
          '</a>' : '') +
        '</div>' +
      '</div>' +
      (side ? '<div class="hero__side" aria-hidden="true">' + side + '</div>' : '') +
      '<div class="scroll-cue container"><span class="scroll-cue__track"><i></i></span><span>下滑，进入立意</span></div>';
  }

  /* ---------------- cases（走廊） ---------------- */
  function renderCases(p) {
    var c = p.cases || {};
    var items = c.items || [];
    /* 一圈 7 个位（真实 + 预留），走两圈：列表里也一直有内容 */
    var MIN_SLOTS = 7;
    var total = MIN_SLOTS * 2;
    var parts = [];
    for (var i = 0; i < total; i++) {
      var k = i % MIN_SLOTS;
      var it = items[k];
      if (it) {
        var art = it.desktop || it.cover;
        var meta = [it.industry, it.year].filter(Boolean).join(' · ');
        parts.push('<button class="frame" data-open-case="' + esc(it.id) + '" data-i="' + i + '" aria-label="打开案例：' + esc(it.title) + '">' +
          '<span class="frame__art"><img src="' + esc(art) + '" alt="' + esc(it.title) + '" loading="' + (i < 2 ? 'eager' : 'lazy') + '" decoding="async" draggable="false"></span>' +
          '<span class="frame__plate">' +
            '<span class="frame__no">' + esc(it.no || '') + '</span>' +
            '<span class="frame__title">' + esc(it.title) + '</span>' +
            '<span class="frame__meta">' + esc(meta) + '</span>' +
          '</span>' +
        '</button>');
      } else {
        parts.push('<div class="frame frame--reserved" aria-hidden="true">' +
          '<span class="frame__art frame__art--empty"><span class="frame__next">NEXT PROJECT</span></span>' +
          '<span class="frame__plate">' +
            '<span class="frame__no">—</span>' +
            '<span class="frame__title">NEXT PROJECT</span>' +
            '<span class="frame__meta">预留展示位</span>' +
          '</span>' +
        '</div>');
      }
    }
    var frames = parts.join('');

    var ticks = items.map(function () { return '<i></i>'; }).join('');

    var sec = document.getElementById('cases');
    sec.classList.add('gallery');
    sec.style.setProperty('--n', Math.max(items.length, 1));
    sec.setAttribute('data-slots', String(total));
    sec.innerHTML =
      '<div class="gallery__stage">' +
        '<div class="gallery__room" aria-hidden="true">' +
          '<div class="room__floor"></div>' +
          '<div class="room__sides"></div>' +
          '<div class="room__glow"></div>' +
        '</div>' +
        '<div class="gallery__scene" id="gallery-scene">' + frames + '</div>' +
        '<div class="gallery__canvas" id="gallery-canvas" aria-hidden="true"></div>' +
        '<div class="gallery__head container">' +
          '<p class="eyebrow">' + esc(c.eyebrow || 'WORK') + '</p>' +
          '<h2 class="h2" id="cases-title">' + raw(c.title || '案例') + '</h2>' +
        '</div>' +
        '<div class="gallery__foot container">' +
          '<span class="gallery__count"><b id="gallery-idx">01</b><span> / ' + String(items.length).padStart(2, '0') + '</span></span>' +
          '<span class="gallery__ticks" aria-hidden="true">' + ticks + '</span>' +
          '<span class="gallery__hint">滚动前进 · 点开看细节</span>' +
        '</div>' +
        '<div class="gallery__hud">' +
          '<div class="gallery__hud-left">' +
            '<span class="gallery__hud-kicker">SELECTED WORK</span>' +
            '<span class="gallery__hud-title">作品档案</span>' +
          '</div>' +
          '<div class="gallery__hud-right">' +
            '<a class="gallery__cta" href="#contact">开始你的专属空间 <span aria-hidden="true">→</span></a>' +
            '<button class="gallery__arrow" type="button" data-gallery-step="-1" aria-label="上一件">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</button>' +
            '<button class="gallery__arrow" type="button" data-gallery-step="1" aria-label="下一件">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12l7 7 7-7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- about ---------------- */
  function renderAbout(p) {
    var a = p.about || {};
    var parts = (a.parts || []).map(function (part, i) {
      var lines = (part.lines || []).map(function (t) { return '<p>' + raw(t) + '</p>'; }).join('');
      return '<article class="belief reveal" data-delay="' + (i + 1) + '">' +
        '<span class="belief__no">' + esc(part.no || '') + '</span>' +
        '<h3 class="belief__title">' + esc(part.title || '') + '</h3>' +
        '<div class="belief__text">' + lines + '</div>' +
      '</article>';
    }).join('');

    var sec = document.getElementById('about');
    sec.innerHTML =
      '<div class="container">' +
        '<p class="eyebrow reveal">' + esc(a.eyebrow || '') + '</p>' +
        '<h2 class="h2 reveal">' + raw(a.title || '') + '</h2>' +
        '<p class="about__lede reveal" data-delay="1">' + raw(a.lede || '') + '</p>' +
        '<div class="beliefs">' + parts + '</div>' +
        (a.foot ? '<p class="about__foot reveal">' + raw(a.foot) + '</p>' : '') +
      '</div>';
  }

  /* ---------------- method（造弓搭靶） ---------------- */
  function renderMethod(p) {
    var m = p.method || {};
    var steps = (m.steps || []).map(function (st, i) {
      var lines = (st.lines || []).map(function (t) { return '<p>' + raw(t) + '</p>'; }).join('');
      return '<li class="mstep reveal" data-delay="' + (i + 1) + '">' +
        '<div class="mstep__head">' +
          '<span class="mstep__no">' + esc(st.no || '') + '</span>' +
          '<span class="mstep__en">' + esc(st.en || '') + '</span>' +
        '</div>' +
        '<div class="mstep__body">' +
          '<h3 class="mstep__title">' + esc(st.title || '') + '<em>' + esc(st.sub || '') + '</em></h3>' +
          '<div class="mstep__text">' + lines + '</div>' +
        '</div>' +
      '</li>';
    }).join('');

    var sec = document.getElementById('method');
    if (!sec) return;
    sec.innerHTML =
      '<div class="container">' +
        '<p class="eyebrow reveal">' + esc(m.eyebrow || '') + '</p>' +
        '<h2 class="h2 reveal">' + raw(m.title || '') + '</h2>' +
        '<p class="method__lede reveal" data-delay="1">' + raw(m.lede || '') + '</p>' +
        '<p class="method__intro reveal" data-delay="1">' + raw(m.intro || '') + '</p>' +
        '<ol class="msteps">' + steps + '</ol>' +
        (m.foot ? '<p class="method__foot reveal">' + raw(m.foot) + '</p>' : '') +
      '</div>';
  }

  function renderServices(p) {
    var s = p.services || {};
    var items = (s.items || []).map(function (it, i) {
      return '<article class="svc reveal" data-delay="' + (i + 1) + '">' +
        '<div class="svc__head">' +
          '<span class="svc__no">' + esc(it.no || '') + '</span>' +
          '<h3 class="svc__title">' + esc(it.title || '') + '</h3>' +
        '</div>' +
        '<dl class="svc__meta">' +
          '<div><dt>适合</dt><dd>' + esc(it['for'] || '') + '</dd></div>' +
          '<div><dt>装什么</dt><dd>' + esc(it.what || '') + '</dd></div>' +
          '<div><dt>交付</dt><dd>' + esc(it.deliver || '') + '</dd></div>' +
        '</dl>' +
        '<p class="svc__one">' + esc(it.one || '') + '</p>' +
      '</article>';
    }).join('');

    var sec = document.getElementById('services');
    sec.innerHTML =
      '<div class="container">' +
        '<p class="eyebrow reveal">' + esc(s.eyebrow || '') + '</p>' +
        '<h2 class="h2 reveal">' + raw(s.title || '') + '</h2>' +
        '<p class="about__lede reveal" data-delay="1">' + raw(s.lead || '') + '</p>' +
        '<div class="svcs">' + items + '</div>' +
        (s.foot ? '<p class="about__foot reveal">' + raw(s.foot) + '</p>' : '') +
      '</div>';
  }
  function renderWhy(p) {
    var w = p.why || {};
    var items = (w.items || []).map(function (it, i) {
      return '<div class="why__item reveal" style="--i:' + i + '">' +
        '<dt>' + esc(it.k) + '</dt>' +
        '<dd>' + esc(it.v) + '</dd>' +
      '</div>';
    }).join('');

    var sec = document.getElementById('why');
    sec.innerHTML =
      '<div class="container">' +
        '<div class="why">' +
          '<div class="why__head">' +
            '<p class="eyebrow">' + esc(w.eyebrow || 'WHY') + '</p>' +
            '<h2 class="h2" id="why-title">' + raw(w.title || '') + '</h2>' +
            '<p class="why__lead">' + esc(w.lead || '') + '</p>' +
          '</div>' +
          '<dl class="why__list">' + items + '</dl>' +
        '</div>' +
        (w.foot ? '<p class="why__foot">' + esc(w.foot) + '</p>' : '') +
      '</div>';
  }

  /* ---------------- pricing ---------------- */
  function renderPricing(p) {
    var pr = p.pricing || {};
    var inc = (pr.includes || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    var exc = (pr.excludes || []).map(function (t) { return '<li class="is-off">' + esc(t) + '</li>'; }).join('');
    var add = (pr.addons || []).map(function (a) {
      return '<li><span>' + esc(a.label) + '</span><b>' + esc(a.price) + '</b></li>';
    }).join('');

    var faq = (pr.faq || []).map(function (f, i) {
      return '<details class="faq__item">' +
        '<summary><span>' + esc(f.q) + '</span><i aria-hidden="true"></i></summary>' +
        '<div class="faq__a"><p>' + raw(f.a) + '</p></div>' +
      '</details>';
    }).join('');

    var sec = document.getElementById('pricing');
    sec.innerHTML =
      '<div class="container">' +
        '<header class="section__head">' +
          '<p class="eyebrow">' + esc(pr.eyebrow || 'PRICING') + '</p>' +
          '<h2 class="h2" id="pricing-title">' + raw(pr.title || '价格') + '</h2>' +
          '<p class="section__intro">' + esc(pr.lead || '') + '</p>' +
        '</header>' +
        '<div class="price reveal">' +
          '<div class="price__top">' +
            '<div class="price__amount">' +
              '<span class="price__cur">' + esc(pr.currency || '¥') + '</span>' +
              '<span class="price__num" data-count="' + esc(pr.base) + '">' + esc(pr.base) + '</span>' +
              '<span class="price__unit">' + esc(pr.unit || '起') + '</span>' +
            '</div>' +
            '<p class="price__note">' + esc(pr.note || '') + '</p>' +
          '</div>' +
          '<div class="price__cols">' +
            '<div class="price__col"><h3>' + esc(pr.includesTitle || '包含') + '</h3><ul class="price__list">' + inc + '</ul></div>' +
            '<div class="price__col"><h3>' + esc(pr.excludesTitle || '不包含') + '</h3><ul class="price__list">' + exc + '</ul></div>' +
            '<div class="price__col"><h3>' + esc(pr.addonsTitle || '加项') + '</h3><ul class="price__list price__list--addons">' + add + '</ul></div>' +
          '</div>' +
          '<p class="price__foot">' + esc(pr.foot || '') + '</p>' +
        '</div>' +
        (faq.length ? '<div class="faq reveal">' +
          '<h3 class="faq__title">' + esc(pr.faqTitle || '常见问题') + '</h3>' +
          '<div class="faq__list">' + faq + '</div>' +
        '</div>' : '') +
      '</div>';
  }

  /* ---------------- process ---------------- */
  function renderProcess(p) {
    var pr = p.process || {};
    var items = (pr.items || []).map(function (it, i) {
      return '<li class="pstep reveal" data-delay="' + (i + 1) + '">' +
        '<div class="pstep__head">' +
          '<span class="pstep__no">' + esc(it.no || '') + '</span>' +
          '<h3 class="pstep__title">' + esc(it.title || '') + '</h3>' +
          '<span class="pstep__sub">' + esc(it.subtitle || '') + '</span>' +
          '<span class="pstep__dur">' + esc(it.dur || '') + '</span>' +
        '</div>' +
        '<dl class="pstep__rows">' +
          '<div><dt>做什么</dt><dd>' + raw(it.do || '') + '</dd></div>' +
          '<div><dt>产出</dt><dd>' + raw(it.out || '') + '</dd></div>' +
          '<div><dt>需要你</dt><dd>' + raw(it.need || '') + '</dd></div>' +
        '</dl>' +
      '</li>';
    }).join('');

    var sec = document.getElementById('process');
    sec.innerHTML =
      '<div class="container">' +
        '<p class="eyebrow reveal">' + esc(pr.eyebrow || '') + '</p>' +
        '<h2 class="h2 reveal">' + raw(pr.title || '') + '</h2>' +
        '<p class="about__lede reveal" data-delay="1">' + raw(pr.lead || '') + '</p>' +
        '<ol class="psteps">' + items + '</ol>' +
        (pr.foot ? '<p class="about__foot reveal">' + raw(pr.foot) + '</p>' : '') +
      '</div>';
  }

  /* ---------------- contact ---------------- */
  function renderContact(p) {
    var c = p.contact || {};
    var lines = (c.lines || []).map(function (t) { return '<p>' + raw(t) + '</p>'; }).join('');
    var actions = (c.actions || []).map(function (a, i) {
      return '<div class="cact reveal" data-delay="' + (i + 1) + '">' +
        '<span class="cact__label">' + esc(a.label) + '</span>' +
        '<span class="cact__text">' + esc(a.text) + '</span>' +
      '</div>';
    }).join('');

    var sec = document.getElementById('contact');
    sec.innerHTML =
      '<div class="container">' +
        '<p class="eyebrow reveal">' + esc(c.eyebrow || '') + '</p>' +
        '<h2 class="h2 reveal">' + raw(c.title || '') + '</h2>' +
        '<div class="contact__body reveal" data-delay="1">' + lines + '</div>' +
        (c.motto ? '<p class="contact__motto reveal" data-delay="2">' + esc(c.motto) + '</p>' : '') +
        '<div class="cacts">' + actions + '</div>' +
        '<div class="contact__cta reveal">' +
          '<button class="btn btn--primary" data-copy="' + esc(c.wechat || '') + '">' +
            '<span class="btn__label">复制微信 ' + esc(c.wechat || '') + '</span>' +
          '</button>' +
        '</div>' +
        (c.note ? '<p class="contact__note">' + esc(c.note) + '</p>' : '') +
      '</div>';
  }

  function renderFooter(p) {
    var f = p.footer || {};
    var el = document.getElementById('footer');
    el.innerHTML =
      '<div class="container footer__inner">' +
        '<p class="footer__brand">' + esc(p.meta.name) + '<span>' + esc(p.meta.latin) + '</span></p>' +
        (f.motto ? '<p class="footer__motto">' + esc(f.motto) + '</p>' : '') +
        '<p class="footer__note">' + esc(f.note || '') + '</p>' +
        '<p class="footer__meta">© ' + esc(f.year || new Date().getFullYear()) + ' · <a href="#top">回到顶部</a></p>' +
      '</div>';
  }

  /* ---------------- 案例详情 ---------------- */
  function detailHTML(it) {
    if (!it) return '';
    var facts = (it.facts || []).map(function (f) {
      return '<div class="dfact"><dt>' + esc(f.k) + '</dt><dd>' + esc(f.v) + '</dd></div>';
    }).join('');
    var body = (it.body || []).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
    var media = '';
    if (it.type === 'web') {
      media = '<div class="detail__media detail__media--web">' +
        desktopFrame(it.desktop, it.domain || '', it.title + ' 桌面端') +
        phoneFrame(it.mobile, it.title + ' 手机端') +
        ((it.scrolls || []).map(function (s, i) {
          return '<img class="detail__scroll" src="' + esc(s) + '" alt="' + esc(it.title) + ' 内页 ' + (i + 1) + '" loading="lazy" decoding="async">';
        }).join('')) +
      '</div>';
    } else {
      media = '<div class="detail__media detail__media--brand">' +
        '<img class="detail__cover" src="' + esc(it.cover) + '" alt="' + esc(it.title) + '" loading="lazy">' +
        ((it.gallery || []).map(function (s, i) {
          return '<img class="detail__shot" src="' + esc(s) + '" alt="' + esc(it.title) + ' 界面 ' + (i + 1) + '" loading="lazy" decoding="async">';
        }).join('')) +
      '</div>';
    }
    var services = (it.services || []).map(function (s) {
      return '<li>' + esc(s) + '</li>';
    }).join('');
    return media +
      '<div class="detail__content">' +
        '<div class="detail__top">' +
          '<span class="detail__no">' + esc(it.no) + ' / ' + esc(it.industry) + '</span>' +
          '<div class="detail__actions">' +
            '<button class="detail__back" data-close data-back>' +
              '<span aria-hidden="true">←</span> 返回展厅' +
            '</button>' +
            '<button class="icon-btn glass-btn" data-close aria-label="关闭">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>' +
        '<h2 class="detail__title">' + esc(it.title) + '</h2>' +
        '<p class="detail__en">' + esc(it.en || '') + ' · ' + esc(it.client || '') + ' · ' + esc(it.year) + '</p>' +
        '<p class="detail__lede">' + esc(it.summary) + '</p>' +
        (it.url
          ? '<a class="detail__site" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">' +
            '访问项目网站 <b>' + esc(it.domain || '') + '</b><span aria-hidden="true">↗</span></a>'
          : (it.domain ? '<span class="detail__site detail__site--plain">项目域名 <b>' + esc(it.domain) + '</b><em>品牌项目 · 站点未公开</em></span>' : '')) +
        '<div class="prose detail__body">' + body + '</div>' +
        (it.idea ? '<section class="detail__block"><h3>设计思路</h3><p>' + esc(it.idea) + '</p></section>' : '') +
        (services ? '<section class="detail__block"><h3>服务内容</h3><ul class="detail__services">' + services + '</ul></section>' : '') +
        (facts ? '<dl class="detail__facts">' + facts + '</dl>' : '') +
        (it.url ? '<a class="btn btn--primary detail__link" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">打开线上站点<span aria-hidden="true">↗</span></a>' : '') +
      '</div>';
  }

  function render(p) {
    applyTheme(p.meta);
    renderHero(p);
    renderAbout(p);
    renderMethod(p);
    renderServices(p);
    renderCases(p);
    renderProcess(p);
    renderPricing(p);
    renderContact(p);
    renderFooter(p);

    var nav = document.getElementById('nav-links');
    nav.innerHTML = (p.nav || []).map(function (n) {
      return '<a class="nav__link" href="#' + esc(n.id) + '" data-spy="' + esc(n.id) + '"><span>' + esc(n.label) + '</span></a>';
    }).join('');

    var menu = document.getElementById('menu-panel');
    menu.innerHTML =
      '<div class="menu__top">' +
        '<span class="menu__brand">' + esc(p.meta.name) + '</span>' +
        '<button class="icon-btn glass-btn menu__close" data-close aria-label="关闭菜单">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        '</button>' +
      '</div>' +
      (p.nav || []).map(function (n, i) {
        return '<a class="menu__link" href="#' + esc(n.id) + '" style="--i:' + i + '"><span class="menu__no">0' + (i + 1) + '</span>' + esc(n.label) + '</a>';
      }).join('') +
      '<div class="menu__foot">' +
        '<a href="javascript:void 0" data-copy="' + esc(p.contact.wechat) + '" data-label="微信号">微信 ' + esc(p.contact.wechat) + '</a>' +
        '<span>' + esc(p.meta.latin) + '</span>' +
      '</div>';
  }

  global.Render = { render: render, detailHTML: detailHTML, esc: esc };
})(window);
