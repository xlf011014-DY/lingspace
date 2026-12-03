/* ============================================================
   dissolve.js — 方形像素溶解转场
   ------------------------------------------------------------
   一层全屏 canvas，按格子逐个填充。
   填充条件：0.6 × 离中心距离 + 0.4 × 随机阈值 < 进度
   所以从中心向外炸开，边缘是抖动的。

   用法：
     Dissolve.run({
       color: '#F7F4ED',
       x: 720, y: 450,      // 溶解中心（px）
       duration: 420,        // 单程时长
       onMid: () => {}      // 完全覆盖时触发
     });
   ============================================================ */
(function () {
  if (window.Dissolve) return;

  var cv = document.createElement('canvas');
  cv.id = 'dissolve';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = [
    'position:fixed',
    'inset:0',
    'width:100%',
    'height:100%',
    'pointer-events:none',
    'z-index:9000',
    'visibility:hidden'
  ].join(';');
  document.body.appendChild(cv);

  var ctx = cv.getContext('2d');
  var cells = [];
  var W = 0;
  var H = 0;
  var cssW = 0;
  var cssH = 0;
  var cs = 0;
  var seed = 7;

  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }

  function build() {
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.ceil(cssW * dpr);
    H = cv.height = Math.ceil(cssH * dpr);

    /* 格子按 CSS 像素算，保证不同 DPR 下看起来一样大 */
    var cssCell = Math.max(9, Math.round(0.012 * cssW));
    cs = cssCell * dpr;

    var cols = Math.ceil(W / cs) + 1;
    var rows = Math.ceil(H / cs) + 1;
    seed = 7;
    cells = new Array(cols * rows);
    var n = 0;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        cells[n++] = { x: x * cs, y: y * cs, r: rand() };
      }
    }
  }

  function ease(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  var MAXD = 1;

  function draw(p, color, cx, cy) {
    if (p <= 0) {
      cv.style.visibility = 'hidden';
      return;
    }
    cv.style.visibility = 'visible';
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = color;

    var limit = p * 1.02;
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      var dx = c.x + cs * 0.5 - cx;
      var dy = c.y + cs * 0.5 - cy;
      var d = Math.sqrt(dx * dx + dy * dy) / MAXD;
      if (0.6 * d + 0.4 * c.r < limit) {
        ctx.fillRect(c.x, c.y, cs + 1, cs + 1);
      }
    }
  }

  var running = false;

  function run(opts) {
    if (running) return;
    var o = opts || {};
    var color = o.color || '#17130A';
    var dur = o.duration || 420;
    var onMid = typeof o.onMid === 'function' ? o.onMid : function () {};

    build();

    var cx = (o.x != null ? o.x : cssW / 2) * (W / cssW);
    var cy = (o.y != null ? o.y : cssH / 2) * (H / cssH);
    var maxX = Math.max(cx, W - cx);
    var maxY = Math.max(cy, H - cy);
    MAXD = Math.sqrt(maxX * maxX + maxY * maxY) || 1;

    running = true;

    /* 兜底：任何情况下都要收干净，别把页面盖死 */
    setTimeout(function () {
      if (running) { draw(0, color, cx, cy); running = false; }
    }, dur * 2 + 900);

    /* 用户要求减少动效：直接切换，不做逐格动画 */
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(1, color, cx, cy);
      onMid();
      setTimeout(function () {
        draw(0, color, cx, cy);
        running = false;
      }, 140);
      return;
    }

    var t0 = performance.now();

    function phaseIn(now) {
      var p = Math.min(1, (now - t0) / dur);
      draw(ease(p), color, cx, cy);
      if (p < 1) {
        requestAnimationFrame(phaseIn);
        return;
      }
      onMid();
      var t1 = performance.now();
      requestAnimationFrame(function phaseOut(now2) {
        var q = Math.min(1, (now2 - t1) / dur);
        draw(ease(1 - q), color, cx, cy);
        if (q < 1) {
          requestAnimationFrame(phaseOut);
        } else {
          draw(0, color, cx, cy);
          running = false;
        }
      });
    }

    requestAnimationFrame(phaseIn);
  }

  /* 只露出中心：从一个点散开（用于"关闭详情回到展厅"） */
  function reveal(opts) {
    if (running) return;
    var o = opts || {};
    var color = o.color || '#F7F4ED';
    var dur = o.duration || 460;
    var onMid = typeof o.onMid === 'function' ? o.onMid : function () {};

    build();
    var cx = (o.x != null ? o.x : cssW / 2) * (W / cssW);
    var cy = (o.y != null ? o.y : cssH / 2) * (H / cssH);
    var maxX = Math.max(cx, W - cx);
    var maxY = Math.max(cy, H - cy);
    MAXD = Math.sqrt(maxX * maxX + maxY * maxY) || 1;

    running = true;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(0, color, cx, cy);
      running = false;
      onMid();
      return;
    }

    draw(1, color, cx, cy);
    onMid();

    var t0 = performance.now();
    requestAnimationFrame(function phaseOut(now) {
      var q = Math.min(1, (now - t0) / dur);
      draw(ease(1 - q), color, cx, cy);
      if (q < 1) {
        requestAnimationFrame(phaseOut);
      } else {
        draw(0, color, cx, cy);
        running = false;
      }
    });
  }

  /* 调试/验收用：直接把某一进度画死，便于截图 */
  function paint(p, color, x, y) {
    build();
    var cx = (x != null ? x : cssW / 2) * (W / cssW);
    var cy = (y != null ? y : cssH / 2) * (H / cssH);
    var maxX = Math.max(cx, W - cx);
    var maxY = Math.max(cy, H - cy);
    MAXD = Math.sqrt(maxX * maxX + maxY * maxY) || 1;
    draw(p, color || '#F7F4ED', cx, cy);
  }

  window.Dissolve = { run: run, reveal: reveal, paint: paint };
})();
