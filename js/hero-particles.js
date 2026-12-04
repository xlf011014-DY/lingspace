/* ============================================================
   hero-particles.js — 首屏星流（Win-Hao/starflow · MIT）
   ------------------------------------------------------------
   默认：一片会流动的星系（galaxy）
   滚到「启程」前：星群聚成「翎」字，再散开
   降级：手机 / 减少动效 / 无 WebGL 时不上，留给 CSS 渐变
   ============================================================ */
import { createAstraScene, DEFAULT_SHAPE_SETTINGS } from '../vendor/starflow.js';

const S = DEFAULT_SHAPE_SETTINGS || {};

function canRun() {
  if (window.innerWidth < 760) return false;
  if (document.documentElement.classList.contains('reduce-motion')) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

function boot() {
  const canvas = document.getElementById('hero-sky');
  if (!canvas) return;
  if (!canRun()) { canvas.remove(); return; }

  let astra;
  try {
    astra = createAstraScene(canvas, {
      introDuration: 4.5,
      flowSpeed: (S.flowSpeed || 1) * 0.55,
      quality: 'full',
      dimSizeScale: S.dimSizeScale,
      fillX: S.fillX,
      fillY: S.fillY,
      ambientColor: '#0b0d12',
      ambientOpacity: S.ambient || 0.42,
      vignette: 0.9,
      reducedMotion: false
    });
  } catch (e) {
    console.warn('[starflow] 初始化失败，退回静态背景', e);
    canvas.remove();
    return;
  }

  const fieldOptions = {
    starCount: 8600,
    palette: 'astra',
    scatter: 0.034,
    size: 2.1,
    backgroundRatio: 0.32,
    rotationDepth: 1.5,
    brightRetention: S.brightRetention
  };

  astra.setSource({ type: 'galaxy' }, fieldOptions);

  /* 滚动：首屏往下滚，星系倾倒并淡出 */
  let raf = 0;
  function readScroll() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const vh = window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, window.scrollY / vh));
      try {
        astra.setScroll({
          progress: p * 0.35,
          tiltProgress: p,
          scatterProgress: p * 0.25,
          contentBounds: null,
          shape: null
        });
      } catch (e) { /* 版本差异，忽略 */ }
      canvas.style.opacity = String(Math.max(0, 1 - p * 0.92));
    });
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  readScroll();

  /* 呼吸：极慢的明暗起伏（18–26 秒一周期），让它像夜空而不是屏幕 */
  let breathRaf = 0;
  const t0 = performance.now();
  function breathe() {
    const t = (performance.now() - t0) / 1000;
    const k = 0.5 + 0.5 * Math.sin(t * 0.28);
    const scrolled = Math.min(1, window.scrollY / (window.innerHeight || 1));
    canvas.style.opacity = String(Math.max(0, (0.86 + k * 0.14) * (1 - scrolled * 0.92)));
    breathRaf = requestAnimationFrame(breathe);
  }
  breathe();

  /* 对外：切换形状 */
  window.__heroAstra = astra;
  window.__heroShape = function (kind, value) {
    try {
      if (kind === 'galaxy') astra.setSource({ type: 'galaxy' }, fieldOptions);
      else if (kind === 'text') astra.setSource({ type: 'text', value: value || '翎', fontWeight: 700 }, fieldOptions);
      else if (kind === 'digits') astra.setSource({ type: 'galaxy-text', value: value || '2026' }, { ...fieldOptions, starCount: 12000 });
      else if (kind === 'shape') astra.setSource({ type: 'paths', paths: value.paths, viewBox: value.viewBox }, fieldOptions);
      return 'ok';
    } catch (e) { return 'err: ' + e.message; }
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
