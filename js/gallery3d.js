/* ============================================================
   gallery3d.js — 环形作品走廊（按 Viktor Oddy Print Gallery 的
   本地实现重写：外圆 18m、内柱 12.2m、墙高 6.2m，全 unlit）

   画框：外墙 36 个、内墙 24 个，作品循环挂。
   画面：品牌色渐变 + 噪点 + 项目截图叠印，所以每个框颜色不同。
   相机：半径 15.1，高 2.2，沿环走；点击滑向作品，再点打开详情。

   对外接口保持不变：window.__gallery3d.state.{progress,target}、
   ling:open-case / ling:goto-contact / ling:close-case。
   ============================================================ */
import * as THREE from 'three';

const HOST_ID = 'gallery-canvas';
const SECTION_ID = 'cases';

const R_OUT = 18;
const R_IN = 12.2;
const WALL_H = 6.2;
const CAM_R = 15.1;
const CAM_Y = 2.2;
const PRINT_W = 1.36;
const PRINT_H = 1.83;
const FRAME_Y = 2.22;

const OUTER_COUNT = 36;
const INNER_COUNT = 24;

const MIN_SLOTS = 7;

const PALETTE = {
  bg: '#f7f0e4',
  outer: '#f3e8d5',
  inner: '#fbf5e8',
  floor: '#ead7bb',
  ceiling: '#f8efdf',
  frame: '#c9a878'
};

/* 每个位置一套品牌色：真实项目用项目自己的，预留位用暖色系 */
const SLOT_COLORS = [
  ['#a95d42', '#eed3a1'],
  ['#748d7f', '#e6d8bb'],
  ['#bd9b6b', '#f1d9c7'],
  ['#8b8975', '#e7dbc1'],
  ['#a36f58', '#ead9be'],
  ['#5f6972', '#e0c9aa'],
  ['#b08a4e', '#f6e7cb']
];

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) {
    return false;
  }
}

function shouldRun() {
  if (!window.SITE || !window.SITE.cases || !window.SITE.cases.items) return false;
  if (document.documentElement.classList.contains('reduce-motion')) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return hasWebGL();
}

/* ---------- 画面纹理：渐变 + 噪点 + 截图叠印 ---------- */
function artTexture(item, idx, img) {
  const small = window.innerWidth < 820;
  const W = small ? 300 : 500;
  const HH = small ? 408 : 680;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = HH;
  const x = c.getContext('2d');
  const pair = SLOT_COLORS[idx % SLOT_COLORS.length];

  const g = x.createLinearGradient(0, 0, W, HH);
  g.addColorStop(0, pair[0]);
  g.addColorStop(1, pair[1]);
  x.fillStyle = g;
  x.fillRect(0, 0, W, HH);

  /* 噪点：让色块有纸感 */
  x.globalAlpha = 0.18;
  for (let n = 0; n < 70; n++) {
    x.fillStyle = n % 2 ? '#ffffff' : '#2a2320';
    x.beginPath();
    x.arc(Math.random() * W, Math.random() * HH, Math.random() * 34, 0, 7);
    x.fill();
  }
  x.globalAlpha = 1;

  /* 真实项目：把截图叠上去，再压一层品牌色让颜色留在里面 */
  if (img && img.width) {
    const s = Math.max(W / img.width, HH / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    x.globalAlpha = 0.82;
    x.drawImage(img, (W - dw) / 2, (HH - dh) / 2, dw, dh);
    x.globalAlpha = 1;

    x.globalAlpha = 0.32;
    x.fillStyle = g;
    x.fillRect(0, 0, W, HH);
    x.globalAlpha = 1;
  }

  /* 底部的纸边 + 标题 */
  const fade = x.createLinearGradient(0, HH - 150, 0, HH);
  fade.addColorStop(0, 'rgba(248,240,223,0)');
  fade.addColorStop(1, 'rgba(248,240,223,.92)');
  x.fillStyle = fade;
  x.fillRect(0, HH - 150, W, 150);

  x.fillStyle = '#4a3f36';
  x.textAlign = 'center';
  x.font = 'italic 40px Georgia, serif';
  x.fillText(item.reserved ? 'NEXT PROJECT' : item.title, W / 2, HH - 66);
  x.fillStyle = 'rgba(74,63,54,.62)';
  x.font = '13px ui-monospace, monospace';
  x.fillText('LING SPACE   /   ' + String(idx + 1).padStart(2, '0'), W / 2, HH - 30);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- 走廊尽头的品牌入口 ---------- */
function brandWallTexture() {
  const W = 900;
  const HH = 620;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = HH;
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, HH);
  x.textAlign = 'center';

  x.fillStyle = '#8a6f3e';
  x.font = '400 54px "Songti SC","Noto Serif SC",Georgia,serif';
  x.fillText('希望您的想法，', W / 2, 180);
  x.fillText('与成果，也留于此处。', W / 2, 252);

  x.fillStyle = 'rgba(138,111,62,.6)';
  x.font = '15px ui-monospace, monospace';
  x.fillText('E V E R Y   I D E A   D E S E R V E S   I T S   O W N   S P A C E .', W / 2, 316);

  x.fillStyle = 'rgba(138,111,62,.44)';
  x.font = '18px "PingFang SC","Microsoft YaHei",sans-serif';
  x.fillText('每一种想法，都值得拥有自己的空间。', W / 2, 356);

  /* 按钮 */
  const bw = 340;
  const bh = 64;
  const bx = (W - bw) / 2;
  const by = 430;
  x.strokeStyle = 'rgba(138,111,62,.55)';
  x.lineWidth = 1.4;
  x.beginPath();
  x.roundRect ? x.roundRect(bx, by, bw, bh, bh / 2) : x.rect(bx, by, bw, bh);
  x.stroke();

  x.fillStyle = '#8a6f3e';
  x.font = '20px "PingFang SC","Microsoft YaHei",sans-serif';
  x.fillText('开始你的专属空间  →', W / 2, by + 40);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- 展签 ---------- */
function labelTexture(item) {
  const W = 600;
  const HH = 140;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = HH;
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, HH);
  x.fillStyle = '#4a3f36';
  x.font = 'italic 30px Georgia, serif';
  x.fillText(item.reserved ? 'NEXT PROJECT' : item.title, 18, 46);
  x.fillStyle = 'rgba(74,63,54,.6)';
  x.font = '15px ui-monospace, monospace';
  x.fillText(item.reserved ? '预留展示位' : ((item.industry || '') + '  ·  ' + (item.year || '')), 18, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- 场景 ---------- */
function createGallery(items, host) {
  const slotCount = Math.max(MIN_SLOTS, items.length);
  const items7 = [];
  for (let i = 0; i < slotCount; i++) {
    const it = items[i];
    items7.push(it
      ? { id: it.id, title: it.title, industry: it.industry, year: it.year, art: it.desktop || it.cover, reserved: false, colorIdx: i }
      : { title: 'NEXT PROJECT', reserved: true, colorIdx: i });
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'gallery3d';
  host.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(PALETTE.bg);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.bg);
  scene.fog = new THREE.Fog(PALETTE.bg, 11, 39);

  const camera = new THREE.PerspectiveCamera(56, 1, 0.05, 100);
  const group = new THREE.Group();
  scene.add(group);

  /* 内外墙 + 地板 + 天花板 */
  function wall(r, h, color, side) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 128, 1, true),
      new THREE.MeshBasicMaterial({ color })
    );
    m.position.y = h / 2;
    group.add(m);
  }
  wall(R_OUT, WALL_H, PALETTE.outer, THREE.BackSide);
  wall(R_IN, WALL_H, PALETTE.inner, THREE.FrontSide);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(R_OUT, 128),
    new THREE.MeshBasicMaterial({ color: PALETTE.floor })
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.CircleGeometry(R_OUT, 128),
    new THREE.MeshBasicMaterial({ color: PALETTE.ceiling, side: THREE.BackSide })
  );
  ceiling.rotation.x = -Math.PI / 2;
  ceiling.position.y = WALL_H;
  group.add(ceiling);

  /* ---------- 画框 ---------- */
  const prints = [];
  const groups = [];
  const frameGeo = new THREE.BoxGeometry(PRINT_W + 0.12, PRINT_H + 0.19, 0.07);
  const planeGeo = new THREE.PlaneGeometry(PRINT_W, PRINT_H);
  const labelGeo = new THREE.PlaneGeometry(PRINT_W, 0.32);
  const frameMat = new THREE.MeshBasicMaterial({ color: PALETTE.frame });

  /* 画面纹理只做 7 张（每个作品一张），几十个画框共享，手机上显存也扛得住 */
  const texCache = new Map();
  function sharedTex(idx) {
    if (!texCache.has(idx)) {
      texCache.set(idx, artTexture(items7[idx % slotCount], idx % slotCount));
    }
    return texCache.get(idx);
  }

  /* 先用占位纹理建好，图片加载完再换 */
  function addPrint(item, idx, angle, radius, inner) {
    const g = new THREE.Group();
    g.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    g.lookAt(inner ? g.position.clone().multiplyScalar(2) : new THREE.Vector3(0, 0, 0));

    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = FRAME_Y;
    g.add(frame);

    const mat = new THREE.MeshBasicMaterial({ map: sharedTex(idx) });
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.set(0, FRAME_Y, 0.041);
    mesh.userData = { index: idx, item };
    g.add(mesh);

    const label = new THREE.Mesh(
      labelGeo,
      new THREE.MeshBasicMaterial({ map: labelTexture(item), transparent: true })
    );
    label.position.set(0, FRAME_Y - PRINT_H / 2 - 0.24, 0.045);
    g.add(label);

    group.add(g);
    prints.push(mesh);
    groups.push(g);
    return mesh;
  }

  /* 画框数量按屏幕定：手机上少一半，网格数量和纹理都省 */
  const small = window.innerWidth < 820;
  const outCount = small ? 18 : OUTER_COUNT;
  const inCount = small ? 12 : INNER_COUNT;

  const meshes = [];
  for (let i = 0; i < outCount; i++) {
    meshes.push(addPrint(items7[i % slotCount], i % slotCount, i * Math.PI * 2 / outCount, R_OUT - 0.04, false));
  }
  for (let i = 0; i < inCount; i++) {
    const k = (i + 3) % slotCount;
    meshes.push(addPrint(items7[k], k, (i + 0.5) * Math.PI * 2 / inCount, R_IN + 0.04, true));
  }

  /* 走廊对面的品牌入口：内墙 180°，避开两侧画框 */
  const brandMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.5),
    new THREE.MeshBasicMaterial({ map: brandWallTexture(), transparent: true, depthWrite: false })
  );
  const bAng = Math.PI;
  brandMesh.position.set(Math.cos(bAng) * (R_IN + 0.06), 2.5, Math.sin(bAng) * (R_IN + 0.06));
  brandMesh.lookAt(0, 2.5, 0);
  brandMesh.userData.intent = 'contact';
  group.add(brandMesh);
  prints.push(brandMesh);

  /* 图片加载后重画纹理由 */
  items7.forEach((it, idx) => {
    if (it.reserved || !it.art) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const tex = artTexture(it, idx % slotCount, img);
      texCache.set(idx % slotCount, tex);
      meshes.forEach(m => {
        if (m.userData.index === idx % slotCount) {
          m.material.map = tex;
          m.material.needsUpdate = true;
        }
      });
    };
    img.src = it.art;
  });

  return { scene, camera, renderer, prints, groups, items7, slotCount, canvas };
}

/* ---------- 启动 ---------- */
function boot() {
  const section = document.getElementById(SECTION_ID);
  const host = document.getElementById(HOST_ID);
  if (!section || !host) return;

  const items = window.SITE.cases.items;
  if (!items.length) return;

  let ctx;
  try {
    ctx = createGallery(items, host);
  } catch (e) {
    console.warn('[gallery3d] 初始化失败，保留 2D 展厅', e);
    return;
  }

  const { scene, camera, renderer, prints, groups, items7, slotCount, canvas } = ctx;
  section.classList.add('is-3d');

  const totalEl = document.querySelector('.gallery__count span');
  if (totalEl) totalEl.textContent = ' / ' + String(slotCount).padStart(2, '0');

  /* 一圈的角度范围：从 0 到 2π */
  const TAU = Math.PI * 2;

  const state = {
    th: 0.14,
    target: 0.14,          /* 弧度 */
    progress: 0.022,       /* 0-1，给外部 HUD 用 */
    focused: false,
    running: false,
    visible: false,
    raf: 0
  };

  let glide = null;
  let openTimer = 0;
  let focusedMesh = null;
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let downTh = 0;

  let lastT = 0;

  function pose() {
    const x = CAM_R * Math.cos(state.th);
    const z = CAM_R * Math.sin(state.th);
    camera.position.set(x, CAM_Y, z);
    camera.lookAt(x + Math.sin(state.th), CAM_Y, z - Math.cos(state.th));
  }

  function syncProgress() {
    let p = state.th % TAU;
    if (p < 0) p += TAU;
    state.progress = p / TAU;
  }

  function tick(now) {
    state.raf = 0;
    if (!state.visible || document.body.classList.contains('is-locked')) {
      state.running = false;
      return;
    }
    state.running = true;

    const t = typeof now === 'number' ? now : performance.now();
    if (!lastT) lastT = t;
    const dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;

    if (glide) {
      const k = Math.min(1, (t - glide.start) / 950);
      const e = 1 - Math.pow(1 - k, 4);
      state.th = glide.from + (glide.to - glide.from) * e;
      if (k >= 1) glide = null;
    } else if (!state.focused) {
      state.th += (state.target - state.th) * (1 - Math.exp(-dt / 0.36));
    }

    syncProgress();
    pose();
    renderer.render(scene, camera);
    state.raf = requestAnimationFrame(tick);
  }

  function start() {
    if (state.running || !state.visible) return;
    state.running = true;
    state.raf = requestAnimationFrame(tick);
  }

  function syncVisible() {
    const r = section.getBoundingClientRect();
    const inside = r.bottom > 120 && r.top < window.innerHeight - 120;
    if (inside === state.visible) return;
    state.visible = inside;
    renderer.domElement.style.visibility = inside ? 'visible' : 'hidden';
    if (inside) { resize(); start(); }
  }

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 70 : 56;
    camera.updateProjectionMatrix();
  }

  /* ---------- 聚焦 ---------- */
  function goFocus(mesh) {
    const p = mesh.parent.position;
    const angle = Math.atan2(p.z, p.x);
    focusedMesh = mesh;
    state.focused = true;
    glide = {
      from: state.th,
      to: state.th + Math.atan2(Math.sin(angle - state.th), Math.cos(angle - state.th)),
      start: performance.now()
    };
    /* 靠近一点 */
    const target = state.th + Math.atan2(Math.sin(angle - state.th), Math.cos(angle - state.th));
    state.target = target;
  }

  function stepBack() {
    if (!state.focused) return;
    state.focused = false;
    focusedMesh = null;
    state.target = state.th + 0.2;
  }

  /* ---------- 交互 ---------- */
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    camera.updateMatrixWorld();
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(prints, false);
    if (hits.length) return hits[0];
    /* 兜底：没打中画面时，取离视线最近的一个作品，避免点了没反应 */
    let best = null;
    let bestD = 1e9;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone();
    prints.forEach(m => {
      const p = new THREE.Vector3();
      m.getWorldPosition(p);
      const to = p.clone().sub(origin);
      const dist = to.length();
      const ang = to.normalize().angleTo(dir);
      if (ang < 0.35 && dist < bestD) { bestD = dist; best = { object: m }; }
    });
    return best;
  }

  canvas.style.cursor = 'grab';

  canvas.addEventListener('pointerdown', e => {
    dragging = true;
    downX = e.clientX;
    downY = e.clientY;
    downTh = state.target;
  });

  canvas.addEventListener('pointermove', e => {
    if (!dragging) {
      canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
      return;
    }
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      state.target = downTh + (Math.abs(dx) > Math.abs(dy) ? dx : dy) * 0.0032;
      state.focused = false;
      focusedMesh = null;
    }
  });

  canvas.addEventListener('pointerup', e => {
    const moved = Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8;
    dragging = false;
    if (moved) return;
    const hit = pick(e);
    if (!hit) { stepBack(); return; }
    const mesh = hit.object;
    /* 品牌入口：直接滚到联系区 */
    if (mesh.userData.intent === 'contact') {
      document.dispatchEvent(new CustomEvent('ling:goto-contact'));
      return;
    }
    const it = mesh.userData.item;
    goFocus(mesh);
    /* 点真实作品：镜头滑过去，落定后直接开详情；预留框只聚焦 */
    if (it && it.id) {
      clearTimeout(openTimer);
      openTimer = setTimeout(function () {
        document.dispatchEvent(new CustomEvent('ling:open-case', { detail: { id: it.id } }));
      }, 1000);
    }
  });

  canvas.addEventListener('pointerleave', () => { dragging = false; });

  /* 用页面滚动位置驱动相机：滚完展厅 section 正好走一圈 */
  function readScroll() {
    const rect = section.getBoundingClientRect();
    const range = section.offsetHeight - window.innerHeight;
    const p = range > 0 ? Math.min(1, Math.max(0, -rect.top / range)) : 0;
    state.target = p * TAU;
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  readScroll();

  window.addEventListener('keydown', e => {
    if (!state.visible) return;
    if (document.querySelector('#detail-dialog[open]') || document.querySelector('#search-dialog[open]')) return;
    const step = Math.PI / 18;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      state.target += step;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      state.target -= step;
    } else if (e.key === 'Escape' && state.focused) {
      stepBack();
    }
  });

  document.addEventListener('ling:close-case', stepBack);

  /* 外部（HUD 箭头、探索按钮）改 state.target 时按 0-1 解释 */
  const rawState = state;
  const proxy = {
    get progress() { return rawState.progress; },
    /* 相机由页面滚动位置驱动，外部写 progress 只是一个空操作 */
    set progress(_v) {},
    get target() { return rawState.progress; },
    set target(v) {
      /* 0-1 → 弧度 */
      const k = Math.max(0, Math.min(1, Number(v) || 0));
      rawState.target = k * TAU;
    },
    get focused() { return rawState.focused; },
    get visible() { return rawState.visible; },
    get running() { return rawState.running; }
  };

  window.addEventListener('scroll', syncVisible, { passive: true });
  window.addEventListener('resize', () => { resize(); syncVisible(); });
  new MutationObserver(() => {
    if (!document.body.classList.contains('is-locked') && state.visible) start();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  resize();
  pose();
  renderer.render(scene, camera);
  renderer.domElement.style.visibility = 'hidden';
  syncVisible();

  window.__gallery3d = {
    scene, camera, renderer, groups, frames: groups, state: proxy,
    totalSlots: slotCount,
    focusFrame: (i, openAfter) => {
      const g = groups[i];
      if (!g || !g.children[1]) return false;
      goFocus(g.children[1]);
      if (openAfter) {
        setTimeout(() => {
          const it = g.children[1].userData.item;
          if (it && it.id) {
            document.dispatchEvent(new CustomEvent('ling:open-case', { detail: { id: it.id } }));
          }
        }, 1050);
      }
      return true;
    },
    unfocus: stepBack
  };
}

if (shouldRun()) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
