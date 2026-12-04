/* ============================================================
   hero-particles.js — 首屏星流（Win-Hao/starflow · MIT）
   ------------------------------------------------------------
   替代原来的背景视频：一片会流动的星系，随滚动倾转。
   降级：手机 / 减少动效 / 无 WebGL 时不上，留给 CSS 渐变。
   ============================================================ */
import { createAstraScene } from '../vendor/starflow.js';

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
      ambientColor: '#0b0d12',
      ambientOpacity: 0.42,
      vignette: 0.9,
      reducedMotion: false
    });
  } catch (e) {
    console.warn('[starflow] 初始化失败，退回静态背景', e);
    canvas.remove();
    return;
  }

  astra.setSource({ type: 'galaxy' }, {
    starCount: 8200,
    size: 2.3,
    scatter: 0.052,
    backgroundRatio: 0.18,
    rotationDepth: 1.6,
    palette: 'astra'
  });

  /* 滚动驱动：首屏往下滚，星系倾倒并淡出 */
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
      canvas.style.opacity = String(Math.max(0, 1 - p * 0.9));
    });
  }

  window.addEventListener('scroll', readScroll, { passive: true });
  readScroll();
  window.__heroAstra = astra;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
