/* ============================================================
   galaxy.js — 翎空间数字星系（brand register · quiet cosmic editorial）
   ------------------------------------------------------------
   中心：LING SPACE（HTML 叠层，不进 canvas）
   轨道：三条椭圆，倾斜，速度按半径递减
   星体：项目 = 实心球 + 辉光；预留 = 空心环
   深空：3 万点星尘 + 极淡星云

   交互：鼠标视差 / 悬停高亮 / 点击聚焦 / 拖拽旋转 / 滚轮缩放
   降级：reduce-motion 冻结、窄屏给静态星图、无 WebGL 回退 2D 列表

   对外：window.__galaxy3d、ling:open-case 事件
   finesse · register=brand · A=nocturne+antique-gold · B=300/650
    * C=orbital-stage · D=three-galaxy · E=deep-space 【SOUL=8 SPECTACLE=8 DENSITY=3】
   ============================================================ */
import * as THREE from 'three';

const HOST_ID = 'galaxy-stage';
const SECTION_ID = 'cases';

/* ---------- 调色：全部避开纯黑纯白，向品牌暖调偏 ---------- */
const C = {
  void: 0x05060a,
  nebula: 0x141a26,
  dust: 0xc9d2e0,
  gold: 0x8a6f3e,
  goldLit: 0xc9a96a,
  line: 0xffffff
};

const RING = [
  { r: 12.2, tilt: 0.21, count: 2, speed: 0.040 },
  { r: 17.4, tilt: -0.14, count: 2, speed: 0.027 },
  { r: 24.8, tilt: 0.31, count: 3, speed: 0.017 }
];

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) { return false; }
}

function canRun() {
  if (!window.SITE || !window.SITE.cases || !window.SITE.cases.items) return false;
  if (window.innerWidth < 900) return false;                 /* 手机给静态星图 */
  if (document.documentElement.classList.contains('reduce-motion')) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return hasWebGL();
}

/* ---------- 星尘：三层，程序生成 ---------- */
function buildDust(scene) {
  const layers = [
    { n: 12000, r: 150, size: 0.30, color: C.dust, opacity: 0.3 },
    { n: 4500, r: 70, size: 0.20, color: 0xdfe6f0, opacity: 0.34 },
    { n: 380, r: 24, size: 0.16, color: 0xfff3dd, opacity: 0.6 }
  ];
  /* 圆形点贴图：不加它是方形像素块，整个星场会像马赛克 */
  const dotTex = (() => {
    const sz = 64, c = document.createElement('canvas');
    c.width = c.height = sz;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.32, 'rgba(255,255,255,.62)');
    gr.addColorStop(0.62, 'rgba(255,255,255,.14)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, sz, sz);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  layers.forEach(L => {
    const pos = new Float32Array(L.n * 3);
    for (let i = 0; i < L.n; i++) {
      /* 球壳分布：半径带抖动，避免同心球感 */
      const u = Math.random(), v = Math.random();
      const th = 2 * Math.PI * u;
      const ph = Math.acos(2 * v - 1);
      const rad = L.r * Math.pow(Math.random(), 0.42);
      pos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = rad * Math.cos(ph) * 0.55;
      pos[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({
      color: L.color, size: L.size, sizeAttenuation: true,
      transparent: true, opacity: L.opacity, depthWrite: false,
      map: dotTex, alphaTest: 0.02,
      blending: THREE.AdditiveBlending
    });
    const pts = new THREE.Points(g, m);
    pts.userData.spin = 0.0006 + Math.random() * 0.0008;
    scene.add(pts);
  });
}


/* ---------- 模型：Blender 导出的顶点 JSON（几十 KB，无需 loader） ---------- */
const MODEL_FILES = {
  cup: 'assets/models/cup.json',
  mountain: 'assets/models/mountain.json',
  stone: 'assets/models/stone.json'
};
const modelCache = {};
const texCache = {};

function loadShot(url, key) {
  if (!url) return;
  const t = new THREE.TextureLoader().load(url, tx => {
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    texCache[key] = tx;
    /* 星体已经建好：把贴图补给对应的球 */
    if (window.__galaxy3d) {
      window.__galaxy3d.orbs.forEach(o => {
        if (o.userData.item && o.userData.item.id === key && o.children[0]) {
          const m = o.children[0].material;
          if (m && !m.map) {
            m.map = tx; m.emissiveMap = tx; m.needsUpdate = true;
          }
        }
      });
    }
  });
}

function jsonToGeometry(d) {
  const pos = new Float32Array(d.v.length * 3);
  for (let i = 0; i < d.v.length; i++) {
    pos[i * 3] = d.v[i][0];
    pos[i * 3 + 1] = d.v[i][1];
    pos[i * 3 + 2] = d.v[i][2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(d.f);
  geo.computeVertexNormals();
  return geo;
}

async function loadModels() {
  const keys = Object.keys(MODEL_FILES);
  await Promise.all(keys.map(async k => {
    try {
      const res = await fetch(MODEL_FILES[k]);
      if (!res.ok) throw new Error(res.status);
      modelCache[k] = jsonToGeometry(await res.json());
    } catch (e) {
      console.warn('[models] 加载失败', k, e);
    }
  }));
}

/* ---------- 星体 ---------- */
function makeOrb(scene, cfg) {
  const g = new THREE.Group();
  let core;
  const shot = cfg.item && (cfg.item.desktop || cfg.item.cover);
  if (false && shot && texCache[cfg.item.id]) {
    /* 球内放一张正对镜头的画面（Sprite，永远朝相机），外层再套玻璃壳 */
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texCache[cfg.item.id],
      transparent: true,
      opacity: 1,
      depthWrite: false
    }));
    const w = cfg.size * 1.62;
    sp.scale.set(w, w * 0.62, 1);
    g.add(sp);

    /* 玻璃壳 */
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.size * 1.05, 48, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0xdce6f4,
        metalness: 0.12,
        roughness: 0.03,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        depthWrite: false
      })
    );
    g.add(shell);

    /* 球的实体感靠一层很淡的球体底，不然只剩一张贴纸 */
    core = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.size, 32, 24),
      new THREE.MeshBasicMaterial({
        color: 0x0a0d14, transparent: true, opacity: 0.55, depthWrite: false
      })
    );
    g.add(core);
  } else if (cfg.modelKey && modelCache[cfg.modelKey]) {
    /* 玻璃球壳：薄、透、高光锐 */
    core = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.size * 1.06, 48, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0xd8e2f2,
        metalness: 0.06,
        roughness: 0.05,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        clearcoat: 1,
        clearcoatRoughness: 0.04
      })
    );
    g.add(core);

    /* 球里的物件：Blender 建好、导成顶点 JSON，这里直接拼几何 */
    const MAT = {
      cup:      { c: 0xE8EAE4, r: 0.28, m: 0.05 },   // 白瓷
      stone:    { c: 0x8E8B84, r: 0.62, m: 0.04 },   // 灰石
      mountain: { c: 0x7E8C7A, r: 0.55, m: 0.06 }    // 青灰山
    };
    const mp = MAT[cfg.modelKey] || { c: 0xcccccc, r: 0.5, m: 0.05 };
    const inner = new THREE.Mesh(
      modelCache[cfg.modelKey],
      new THREE.MeshStandardMaterial({
        color: mp.c,
        roughness: mp.r,
        metalness: mp.m,
        emissive: mp.c,
        emissiveIntensity: 0.18
      })
    );
    inner.scale.setScalar(cfg.size * 1.85);
    g.add(inner);
  } else {
    core = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.size, 32, 24),
      new THREE.MeshStandardMaterial({
        color: cfg.color,
        roughness: cfg.reserved ? 0.55 : 0.42,
        metalness: 0.12,
        emissive: cfg.color,
        emissiveIntensity: cfg.reserved ? 0.05 : 0.16
      })
    );
    g.add(core);
  }

  /* 辉光：sprite，比后处理便宜得多 */
  const glowTex = (() => {
    const s = 128, c = document.createElement('canvas');
    c.width = c.height = s;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,.85)');
    gr.addColorStop(0.28, 'rgba(255,255,255,.22)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
  })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: cfg.glowColor || cfg.color,
    transparent: true, opacity: cfg.reserved ? 0.18 : 0.5,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  glow.scale.setScalar(cfg.size * (cfg.reserved ? 4 : 6));
  g.add(glow);

  /* 预留位：外面套一个环 */
  if (cfg.reserved) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.size * 1.9, 0.012, 8, 64),
      new THREE.MeshBasicMaterial({ color: C.gold, transparent: true, opacity: 0.35 })
    );
    ring.rotation.x = Math.PI / 2.2;
    g.add(ring);
  }

  /* 大气层：比本体大 32% 的反面球，加性混合，给球一圈光边 */
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(cfg.size * 1.32, 32, 24),
    new THREE.MeshBasicMaterial({
      color: cfg.glowColor || cfg.color,
      transparent: true,
      opacity: cfg.reserved ? 0.04 : 0.1,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  g.add(atmo);

  /* 表面细纹：极淡的环带，让球不死板 */
  if (!cfg.reserved) {
    for (let k = 0; k < 2; k++) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.size * (1.01 + k * 0.02), cfg.size * 0.012, 6, 40),
        new THREE.MeshBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0.06 + k * 0.03, depthWrite: false
        })
      );
      band.rotation.x = Math.PI / 2 + (k ? 0.4 : -0.2);
      band.rotation.z = k ? 0.5 : -0.3;
      g.add(band);
    }
  }

  g.userData = cfg;
  scene.add(g);
  return g;
}

function buildRingLine(scene, r, tilt) {
  const pts = [];
  const seg = 168;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({
    color: C.line, transparent: true, opacity: 0.13
  }));
  line.rotation.z = tilt;
  scene.add(line);
  return line;
}


/* ---------- 中心星球：用 canvas 画大陆/海洋，再贴到球上 ---------- */
function makePlanetTexture() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');

  /* 海：从深蓝黑到暗金 */
  const sea = x.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#131a26');
  sea.addColorStop(0.45, '#1d2636');
  sea.addColorStop(0.55, '#222b3a');
  sea.addColorStop(1, '#0d131c');
  x.fillStyle = sea;
  x.fillRect(0, 0, W, H);

  /* 大陆：用随机圆斑聚成块，边缘柔化 */
  function blob(cx, cy, r, col, alpha) {
    const g = x.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, col.replace('ALPHA', alpha));
    g.addColorStop(0.62, col.replace('ALPHA', alpha * 0.55));
    g.addColorStop(1, col.replace('ALPHA', 0));
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(cx, cy, r * (1 + Math.random() * 0.4), r * (0.6 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * 2);
    x.fill();
  }

  /* 三块大陆 */
  const lands = [
    { x: 0.22, y: 0.42, r: 150 },
    { x: 0.58, y: 0.36, r: 190 },
    { x: 0.82, y: 0.6, r: 130 }
  ];
  lands.forEach(L => {
    for (let i = 0; i < 26; i++) {
      blob(
        L.x * W + (Math.random() - 0.5) * L.r * 2.2,
        L.y * H + (Math.random() - 0.5) * L.r * 1.2,
        L.r * (0.3 + Math.random() * 0.55),
        'rgba(158,136,98,ALPHA)',
        0.24 + Math.random() * 0.22
      );
    }
  });

  /* 极地：上下压暗 */
  const pole = x.createLinearGradient(0, 0, 0, H);
  pole.addColorStop(0, 'rgba(6,8,14,.9)');
  pole.addColorStop(0.22, 'rgba(6,8,14,0)');
  pole.addColorStop(0.78, 'rgba(6,8,14,0)');
  pole.addColorStop(1, 'rgba(6,8,14,.9)');
  x.fillStyle = pole;
  x.fillRect(0, 0, W, H);

  /* 细颗粒，避免大面积纯色 */
  for (let i = 0; i < 4000; i++) {
    x.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.035) + ')';
    x.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}


/* ---------- 云层贴图：白色云雾 + 透明底，叠在星球上缓慢自转 ---------- */
function makeCloudTexture() {
  const W = 2048, H = 1024;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.clearRect(0, 0, W, H);

  /* 三组团簇：赤道附近更密，两极稀 */
  const belts = [
    { y: 0.30, n: 90, r: 120, a: 0.30 },
    { y: 0.48, n: 130, r: 160, a: 0.38 },
    { y: 0.66, n: 80, r: 110, a: 0.26 }
  ];
  belts.forEach(b => {
    for (let i = 0; i < b.n; i++) {
      const cx = Math.random() * W;
      const cy = (b.y + (Math.random() - 0.5) * 0.16) * H;
      const r = b.r * (0.4 + Math.random() * 1.1);
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      const a = b.a * (0.35 + Math.random() * 0.65);
      g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
      g.addColorStop(0.55, 'rgba(255,255,255,' + (a * 0.35) + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(cx, cy, r, r * (0.4 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * 2);
      x.fill();
    }
  });

  /* 涡旋：几条细长的弧，暗示气流 */
  x.strokeStyle = 'rgba(255,255,255,.12)';
  for (let i = 0; i < 40; i++) {
    const cx = Math.random() * W;
    const cy = (0.3 + Math.random() * 0.4) * H;
    const w = 60 + Math.random() * 220;
    x.lineWidth = 2 + Math.random() * 7;
    x.beginPath();
    x.ellipse(cx, cy, w, w * 0.22, (Math.random() - 0.5) * 0.8, 0, Math.PI * 2);
    x.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/* ---------- 星云背景：包住整个场景的大球 ---------- */
function makeNebulaTexture() {
  const W = 2048, H = 1024;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');

  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070a14');
  bg.addColorStop(0.45, '#0c1220');
  bg.addColorStop(1, '#070a14');
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);

  /* 星云团：冷暖交替，大而柔 */
  const neb = [
    { x: 0.16, y: 0.30, r: 460, c: '58,74,120', a: 0.46 },
    { x: 0.30, y: 0.46, r: 300, c: '132,104,70', a: 0.30 },
    { x: 0.62, y: 0.22, r: 520, c: '44,58,104', a: 0.40 },
    { x: 0.80, y: 0.60, r: 420, c: '96,80,96', a: 0.30 },
    { x: 0.48, y: 0.78, r: 380, c: '40,64,100', a: 0.34 },
    { x: 0.92, y: 0.36, r: 260, c: '150,120,80', a: 0.24 }
  ];
  neb.forEach(n => {
    const g = x.createRadialGradient(n.x * W, n.y * H, 0, n.x * W, n.y * H, n.r);
    g.addColorStop(0, 'rgba(' + n.c + ',' + n.a + ')');
    g.addColorStop(0.45, 'rgba(' + n.c + ',' + (n.a * 0.4) + ')');
    g.addColorStop(1, 'rgba(' + n.c + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  });

  /* 银河带：斜穿画面的柔光 + 细密尘埃 */
  x.save();
  x.translate(W * 0.5, H * 0.52);
  x.rotate(-0.32);
  const band = x.createLinearGradient(0, -170, 0, 170);
  band.addColorStop(0, 'rgba(200,214,240,0)');
  band.addColorStop(0.5, 'rgba(206,218,242,.22)');
  band.addColorStop(1, 'rgba(200,214,240,0)');
  x.fillStyle = band;
  x.fillRect(-W, -170, W * 2, 340);
  x.restore();

  /* 不放星点：这张图铺在 300 半径的球上会被放大成糊块，星点交给星尘层 */

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- 中心星球 + 环 ---------- */
function buildCore(scene) {
  const R = 4.6;
  const tex = makePlanetTexture();

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(R, 72, 48),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.92,
      metalness: 0.02,
      emissive: 0x2a2418,
      emissiveIntensity: 0.85,
      envMapIntensity: 0.4
    })
  );
  scene.add(planet);

  /* 云层：比本体大 1.2%，半透明，缓慢自转 */
  const cloudMesh = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.012, 72, 48),
    new THREE.MeshStandardMaterial({
      map: makeCloudTexture(),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      roughness: 1,
      metalness: 0,
      emissive: 0xffffff,
      emissiveIntensity: 0.06
    })
  );
  scene.add(cloudMesh);

  /* 大气：外圈一层柔光壳 */
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.14, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0xc9a96a, transparent: true, opacity: 0.09,
      side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  scene.add(atmo);

  /* 环：四条极细的线，像土星环的缝隙，不要一整片 */
  const rings = [
    { r: 1.42, w: 0.016, op: 0.42 },
    { r: 1.52, w: 0.020, op: 0.26 },
    { r: 1.60, w: 0.012, op: 0.34 },
    { r: 1.70, w: 0.010, op: 0.18 }
  ];
  rings.forEach((cfg, i) => {
    const rg = new THREE.RingGeometry(R * cfg.r, R * (cfg.r + cfg.w), 192, 1);
    const rm = new THREE.MeshBasicMaterial({
      color: i === 1 ? 0x8a7a58 : 0xe0c894,
      transparent: true, opacity: cfg.op, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(rg, rm);
    ring.rotation.x = Math.PI / 2.42;
    ring.rotation.z = 0.16;
    scene.add(ring);
  });

  return { planet, cloudMesh };
}


/* ---------- 程序化星空环境贴图：给所有材质一层反射 ---------- */
function makeEnvMap() {
  const W = 2048, H = 1024;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');

  /* 底色：深蓝黑 */
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#04050a');
  bg.addColorStop(0.5, '#070a12');
  bg.addColorStop(1, '#04050a');
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);

  /* 星云：大块极柔的色斑（暖金 + 冷蓝），决定反射的颜色倾向 */
  const clouds = [
    { x: 0.18, y: 0.3, r: 420, c: '138,110,70', a: 0.30 },
    { x: 0.55, y: 0.18, r: 520, c: '70,90,140', a: 0.13 },
    { x: 0.82, y: 0.55, r: 460, c: '110,90,80', a: 0.11 },
    { x: 0.35, y: 0.72, r: 380, c: '60,80,120', a: 0.10 },
    { x: 0.68, y: 0.85, r: 340, c: '120,100,72', a: 0.08 }
  ];
  clouds.forEach(cl => {
    const g = x.createRadialGradient(cl.x * W, cl.y * H, 0, cl.x * W, cl.y * H, cl.r);
    g.addColorStop(0, 'rgba(' + cl.c + ',' + cl.a + ')');
    g.addColorStop(0.5, 'rgba(' + cl.c + ',' + (cl.a * 0.35) + ')');
    g.addColorStop(1, 'rgba(' + cl.c + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  });

  /* 星点：分三档亮度，少量带色温 */
  for (let i = 0; i < 2600; i++) {
    const px = Math.random() * W;
    const py = Math.random() * H;
    const r = Math.random() < 0.92 ? (0.5 + Math.random() * 0.9) : (1.4 + Math.random() * 1.6);
    const t = Math.random();
    const col = t < 0.12 ? '200,215,255' : t < 0.24 ? '255,236,200' : '235,240,250';
    const a = 0.25 + Math.random() * 0.6;
    x.fillStyle = 'rgba(' + col + ',' + a + ')';
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
  }

  /* 一条横贯的银河带：模糊的白 */
  const band = x.createLinearGradient(0, H * 0.42, 0, H * 0.62);
  band.addColorStop(0, 'rgba(210,220,240,0)');
  band.addColorStop(0.5, 'rgba(210,220,240,.07)');
  band.addColorStop(1, 'rgba(210,220,240,0)');
  x.fillStyle = band;
  x.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- 主场景 ---------- */
function createGalaxy(host, items) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.void);
  try {
    scene.environment = makeEnvMap();
    if ('environmentIntensity' in scene) scene.environmentIntensity = 0.55;
  } catch (e) { /* 老设备忽略 */ }
  scene.fog = new THREE.FogExp2(C.void, 0.014);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
  const camState = { r: 33, theta: 0.28, phi: 1.36, ty: 0 };
  /* phi: 与 +Y 的夹角，1.02rad ≈ 58°，略微俯视 */

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  /* 光：一颗中心冷光 + 一盏极弱顶光 */
  scene.add(new THREE.PointLight(0xffe9c6, 2.2, 60, 2));
  const key = new THREE.DirectionalLight(0xbcd0ff, 0.5);
  key.position.set(-6, 12, 8);
  scene.add(key);
  scene.add(new THREE.AmbientLight(0x2a3140, 1.1));

  /* 远景星云：包住场景的大球，抵消 fog 让背景有画面 */
  const nebula = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 24),
    new THREE.MeshBasicMaterial({
      map: makeNebulaTexture(),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  nebula.renderOrder = -1;
  scene.add(nebula);

  buildDust(scene);
  const core = buildCore(scene);
  const corePlanet = core.planet;
  const coreClouds = core.cloudMesh;

  /* 斜侧光：给球一个明暗交界，不要均匀发亮 */
  const coreKey = new THREE.DirectionalLight(0xffe3b0, 2.6);
  coreKey.position.set(-10, 6, 14);
  scene.add(coreKey);
  const coreRim = new THREE.DirectionalLight(0x6f86b8, 0.9);
  coreRim.position.set(8, -4, -12);
  scene.add(coreRim);

  /* 三条轨道 + 星体 */
  const orbs = [];
  let ringIdx = 0;
  RING.forEach((ring, ri) => {
    buildRingLine(scene, ring.r, ring.tilt);
    for (let i = 0; i < ring.count; i++) {
      const it = items[ringIdx];
      const reserved = !it;
      const base = (ringIdx * 2.4 + ri * 1.7) % (Math.PI * 2);
      const size = reserved ? 0.36 : (it.id === 'yiyeyishi' ? 1.15 : 0.98);
      const color = reserved ? C.gold
        : (it.id === 'yiyeyishi' ? 0xb0653c
          : it.id === 'lingcha' ? 0x6f8a6a
            : 0x8a9a9a);

      const modelKey = reserved ? null
        : (it.id === 'shanxiafeng' ? 'mountain'
          : it.id === 'lingcha' ? 'stone'
            : 'cup');
      const orb = makeOrb(scene, {
        idx: ringIdx, item: it, reserved,
        size, color, modelKey,
        glowColor: reserved ? C.gold : color,
        ring, base
      });
      orbs.push(orb);
      ringIdx++;
    }
  });

  return { scene, camera, renderer, orbs, camState, corePlanet, coreClouds };
}

/* ---------- 启动 ---------- */
async function boot() {
  const section = document.getElementById(SECTION_ID);
  const host = document.getElementById(HOST_ID);
  if (!section || !host) return;

  const items = (window.SITE.cases.items || []).slice();
  const slotTotal = Math.max(7, items.length);

  let G;
  try {
    items.forEach(it => {
      const u = it.desktop || it.cover;
      if (u) loadShot(u, it.id);
    });
    await loadModels();
    G = createGalaxy(host, items);
  } catch (e) {
    console.warn('[galaxy] 初始化失败，保留 2D 列表', e);
    return;
  }

  const { scene, camera, renderer, orbs, camState, corePlanet, coreClouds } = G;
  section.classList.add('is-galaxy');

  const state = {
    running: false, visible: false, raf: 0,
    hovered: -1, focused: -1,
    t: 0, lastT: 0,
    dragging: false, dragX: 0, dragY: 0,
    camFrom: null, camTo: null, focusT: 1
  };

  /* ---- 相机 ---- */
  function placeCamera() {
    const { r, theta, phi, ty } = camState;
    camera.position.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi) + 2.4,
      r * Math.sin(phi) * Math.sin(theta)
    );
    camera.lookAt(0, ty, 0);
  }

  function focusOrb(i) {
    const orb = orbs[i];
    if (!orb) return;
    const p = orb.position;
    const dir = p.clone().normalize();
    const d = orb.userData.size * 6.5;
    state.camFrom = { r: camState.r, theta: camState.theta, phi: camState.phi, ty: camState.ty };
    state.camTo = {
      r: Math.max(d, 3.2),
      theta: Math.atan2(p.z, p.x),
      phi: 1.22,
      ty: p.y
    };
    state.focusT = 0;
    state.focused = i;
  }

  function unfocus() {
    if (state.focused < 0) return;
    state.focused = -1;
    state.camFrom = { r: camState.r, theta: camState.theta, phi: camState.phi, ty: camState.ty };
    state.camTo = { r: 33, theta: 0.28, phi: 1.36, ty: 0 };
    state.focusT = 0;
  }

  /* ---- HTML 标签跟随星体 ---- */
  const labelEls = Array.prototype.slice.call(document.querySelectorAll(".glabel"));
  const labelVec = new THREE.Vector3();
  function updateLabels() {
    if (!labelEls.length) return;
    const w = renderer.domElement.clientWidth;
    const h = renderer.domElement.clientHeight;
    orbs.forEach((o, i) => {
      const el = labelEls[i];
      if (!el) return;
      labelVec.copy(o.position).project(camera);
      const x = (labelVec.x * 0.5 + 0.5) * w;
      const y = (-labelVec.y * 0.5 + 0.5) * h;
      const behind = labelVec.z > 1;
      const near = state.hovered === i || state.focused === i;
      const up = i % 2 === 0;
      el.style.left = (x + 22).toFixed(1) + "px";
      el.style.top = (y + (up ? -46 : 14)).toFixed(1) + "px";
      el.style.opacity = (behind || !near) ? "0" : "1";
      el.classList.toggle("is-near", near);
      el.style.pointerEvents = near ? "auto" : "none";
    });
  }

  /* ---- 循环 ---- */
  function tick(now) {
    state.raf = 0;
    if (!state.visible || document.body.classList.contains('is-locked')) { state.running = false; return; }
    state.running = true;

    const t = typeof now === 'number' ? now : performance.now();
    if (!state.lastT) state.lastT = t;
    const dt = Math.min(0.05, (t - state.lastT) / 1000);
    state.lastT = t;
    state.t += dt;

    /* 星体公转 + 自转 + 呼吸 */
    orbs.forEach((o, i) => {
      const u = o.userData;
      const a = u.base + state.t * u.ring.speed;
      const rr = u.ring.r;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      const y = Math.sin(a * 0.5 + u.base) * 0.42 - Math.sin(u.ring.tilt) * rr * 0.16;
      o.position.set(x, y, z);

      const hover = state.hovered === i ? 1.16 : 1;
      const focus = state.focused === i ? 1.22 : 1;
      /* 有焦点时，非焦点星体缩小退场 */
      const away = (state.focused >= 0 && state.focused !== i) ? 0.34 : 1;
      const s = hover * focus * away;
      o.scale.lerp(new THREE.Vector3(s, s, s), 0.1);

      /* 大气层：悬停时撑开一圈 */
      const atmo = o.children[2];
      if (atmo && atmo.material) {
        const want = (state.hovered === i ? 0.2 : 0.1) * away;
        atmo.material.opacity += (want - atmo.material.opacity) * 0.1;
      }

      const breathe = 0.5 + 0.5 * Math.sin(state.t * 0.9 + u.base * 2);
      const glow = o.children[1];
      if (glow && glow.material) {
        glow.material.opacity = (u.reserved ? 0.16 : 0.42) + breathe * 0.14;
      }
      o.rotation.y += dt * 0.12;
    });

    /* 相机聚焦插值 */
    if (state.focusT < 1 && state.camFrom && state.camTo) {
      state.focusT = Math.min(1, state.focusT + dt / 1.1);
      const e = 1 - Math.pow(1 - state.focusT, 3);
      camState.r = state.camFrom.r + (state.camTo.r - state.camFrom.r) * e;
      camState.phi = state.camFrom.phi + (state.camTo.phi - state.camFrom.phi) * e;
      camState.ty = state.camFrom.ty + (state.camTo.ty - state.camFrom.ty) * e;
      let dt2 = state.camTo.theta - state.camFrom.theta;
      while (dt2 > Math.PI) dt2 -= Math.PI * 2;
      while (dt2 < -Math.PI) dt2 += Math.PI * 2;
      camState.theta = state.camFrom.theta + dt2 * e;
    }

    /* 云层比星球慢一点点，制造相对运动 */
    if (coreClouds) coreClouds.rotation.y += dt * 0.035;
    if (corePlanet) corePlanet.rotation.y += dt * 0.012;

    placeCamera();
    updateLabels();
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
    const inside = r.bottom > 160 && r.top < window.innerHeight - 160;
    if (inside === state.visible) return;
    state.visible = inside;
    renderer.domElement.style.visibility = inside ? 'visible' : 'hidden';
    if (inside) { resize(); start(); }
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 60 : 45;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }

  /* ---- 拾取 ---- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  const cores = orbs.map(o => o.children[0]);

  function pick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    camera.updateMatrixWorld();
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(cores, false)[0];
    if (!hit) return -1;
    return orbs.findIndex(o => o.children[0] === hit.object);
  }

  /* ---- 交互 ---- */
  const canvas = renderer.domElement;
  canvas.style.cursor = 'grab';

  canvas.addEventListener('pointerdown', e => {
    state.dragging = true;
    state.dragX = e.clientX; state.dragY = e.clientY;
    canvas.style.cursor = 'grabbing';
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', e => {
    if (state.dragging) {
      const dx = e.clientX - state.dragX;
      const dy = e.clientY - state.dragY;
      camState.theta -= dx * 0.004;
      camState.phi = Math.min(1.45, Math.max(0.42, camState.phi - dy * 0.003));
      state.dragX = e.clientX; state.dragY = e.clientY;
      return;
    }
    const i = pick(e);
    state.hovered = i;
    canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
    /* HTML tooltip 跟随 */
    const tip = document.getElementById('galaxy-tip');
    if (tip) {
      if (i >= 0) {
        const orb = orbs[i];
        const u = orb.userData;
        tip.textContent = u.reserved ? 'NEXT PROJECT' : (u.item.title + ' · ' + (u.item.industry || ''));
        tip.style.left = (e.clientX + 16) + 'px';
        tip.style.top = (e.clientY - 10) + 'px';
        tip.classList.add('is-on');
      } else {
        tip.classList.remove('is-on');
      }
    }
  });

  canvas.addEventListener('pointerup', e => {
    const moved = Math.abs(e.clientX - state.dragX) > 6;
    state.dragging = false;
    canvas.style.cursor = 'grab';
    if (moved) return;
    const i = pick(e);
    if (i < 0) { unfocus(); return; }
    const u = orbs[i].userData;
    if (state.focused === i && u.item && u.item.id) {
      document.dispatchEvent(new CustomEvent('ling:open-case', { detail: { id: u.item.id } }));
    } else {
      focusOrb(i);
      if (u.item && u.item.id) {
        clearTimeout(state.openTimer);
        state.openTimer = setTimeout(() => {
          if (state.focused === i) {
            document.dispatchEvent(new CustomEvent('ling:open-case', { detail: { id: u.item.id } }));
          }
        }, 1300);
      }
    }
  });

  canvas.addEventListener('pointerleave', () => {
    state.dragging = false;
    state.hovered = -1;
    const tip = document.getElementById('galaxy-tip');
    if (tip) tip.classList.remove('is-on');
  });

  canvas.addEventListener('wheel', e => {
    if (document.body.classList.contains('is-locked')) return;
    e.preventDefault();
    camState.r = Math.min(64, Math.max(7, camState.r + e.deltaY * 0.035));
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (!state.visible) return;
    if (document.querySelector('#detail-dialog[open]') || document.querySelector('#search-dialog[open]')) return;
    if (e.key === 'Escape' && state.focused >= 0) unfocus();
    if (e.key === 'ArrowRight') { focusOrb((Math.max(state.focused, -1) + 1) % orbs.length); }
    if (e.key === 'ArrowLeft') { focusOrb((Math.max(state.focused, 0) - 1 + orbs.length) % orbs.length); }
  });

  document.addEventListener('ling:close-case', unfocus);

  window.addEventListener('scroll', syncVisible, { passive: true });
  window.addEventListener('resize', () => { resize(); syncVisible(); });
  new MutationObserver(() => {
    if (!document.body.classList.contains('is-locked') && state.visible) start();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  resize();
  placeCamera();
  renderer.render(scene, camera);
  renderer.domElement.style.visibility = 'hidden';
  syncVisible();

  window.__galaxy3d = { scene, camera, renderer, orbs, state, camState };
}

if (canRun()) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
