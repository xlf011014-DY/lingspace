/* ============================================================
   gallery3d.js — Three.js 数字作品长廊（弧形美术馆版）
   ------------------------------------------------------------
   空间：一段半径 72m 的缓弧，走廊宽 6m、高 3.6m。
   顶部有一条沿弧线的天窗，落在墙顶的洗墙灯，地面是微水泥。
   画框沿弧线交替挂在两侧，尽头是品牌文字墙。

   槽位：总展示位 = max(MIN_SLOTS, 真实项目数)。真实项目优先占位，
   剩下的自动变成 NEXT PROJECT 预留框。

   降级：<760px、reduce-motion、无 WebGL、file:// 都保留 2D 展厅。
   ============================================================ */
import * as THREE from 'three';
import { Reflector } from '../vendor/Reflector.js';
import { EffectComposer } from '../vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/postprocessing/RenderPass.js';
import { SSAOPass } from '../vendor/postprocessing/SSAOPass.js';
import { OutputPass } from '../vendor/postprocessing/OutputPass.js';

const HOST_ID = 'gallery-canvas';
const SECTION_ID = 'cases';

const MIN_SLOTS = 7;

const CURVE = {
  R: 72,
  width: 6.0,
  height: 6.2,
  aStart: -0.06,
  aEnd: 0.92,
  frameA0: 0.105,
  frameStep: 0.0825,
  frameY: 1.95
};

const FRAME = {
  maxW: 2.2,
  maxH: 2.6,
  gap: 3.7,
  startZ: 7.6
};

/* 七个位置各有一套卡纸 / 框色，让一圈下来颜色不重样 */
const SLOT_COLORS = [
  { mat: 0xFDFBF6, frame: 0x9A8468, tint: '#FBF8F1' },
  { mat: 0xFBF1DF, frame: 0xB08A4E, tint: '#FAF0DC' },
  { mat: 0xEEF2F0, frame: 0x7E8C86, tint: '#EDF2EF' },
  { mat: 0xFBF4E8, frame: 0xC4A87E, tint: '#FAF2E2' },
  { mat: 0xF4EFE7, frame: 0xA9997F, tint: '#F3EDE3' },
  { mat: 0xEFF3EF, frame: 0x8FA396, tint: '#EEF3EE' },
  { mat: 0xF9F0E9, frame: 0xBE9282, tint: '#F8EEE6' }
];

const PALETTE = {
  wall: 0xf8f4ec,
  floor: 0xd9d4c8,
  ceiling: 0xfbf8f2,
  oak: 0xad9a7c,
  oakHover: 0xbfae92,
  oakDeep: 0xa3906f,
  champagne: 0xc3ab84,
  mat: 0xfcfaf5,
  fog: 0xf2eee5
};

/* ---------- 弧线工具 ---------- */
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();

function centerAt(a, out) {
  out = out || _c;
  return out.set(CURVE.R - CURVE.R * Math.cos(a), 0, -CURVE.R * Math.sin(a));
}
function normalAt(a, out) {
  out = out || _n;
  return out.set(Math.cos(a), 0, Math.sin(a));
}

/* ---------- 几何 ---------- */
function ribbonGeometry(a0, a1, steps, halfW, y) {
  const pos = [];
  const uv = [];
  const idx = [];
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    centerAt(a, c);
    normalAt(a, n);
    const lx = c.x - n.x * halfW;
    const lz = c.z - n.z * halfW;
    const rx = c.x + n.x * halfW;
    const rz = c.z + n.z * halfW;
    pos.push(lx, y, lz, rx, y, rz);
    uv.push(t * 18, 0, t * 18, 1);
    if (i < steps) {
      const p = i * 2;
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function wallGeometry(a0, a1, steps, halfW, side) {
  const pos = [];
  const uv = [];
  const idx = [];
  const nrm = [];
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    centerAt(a, c);
    normalAt(a, n);
    const x = c.x + side * halfW * n.x;
    const z = c.z + side * halfW * n.z;
    pos.push(x, 0, z, x, CURVE.height, z);
    const nx = -side * n.x;
    const nz = -side * n.z;
    nrm.push(nx, 0, nz, nx, 0, nz);
    uv.push(t * 18, 0, t * 18, 1);
    if (i < steps) {
      const p = i * 2;
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  return geo;
}

/* ---------- 纹理学 ---------- */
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
  if (window.innerWidth < 760) return false;
  if (document.documentElement.classList.contains('reduce-motion')) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return hasWebGL();
}

function frameSize(ratio) {
  const parts = String(ratio || '4/3').split('/').map(Number);
  const rw = parts[0] > 0 ? parts[0] : 4;
  const rh = parts[1] > 0 ? parts[1] : 3;
  let w = FRAME.maxW;
  let h = (w * rh) / rw;
  if (h > FRAME.maxH) {
    h = FRAME.maxH;
    w = (h * rw) / rh;
  }
  return { w, h };
}

/* 墙面：暖白底 + 顶部洗墙光 + 竖向分缝 */
function wallTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#f8f4ec';
  g.fillRect(0, 0, s, s);
  const grad = g.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, 'rgba(255,251,240,1)');
  grad.addColorStop(0.12, 'rgba(255,250,238,0.5)');
  grad.addColorStop(0.42, 'rgba(252,246,236,0.08)');
  grad.addColorStop(0.78, 'rgba(120,108,90,0.1)');
  grad.addColorStop(1, 'rgba(92,82,66,0.2)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(136,124,106,0.2)';
  g.fillRect(0, 0, 1.5, s);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 天窗：柔和天光 + 横向格栅 */
function skylightTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#f4eee0';
  g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(255,252,244,0.55)';
  g.fillRect(0, 0, s, s * 0.5);
  g.fillStyle = 'rgba(96,86,70,0.32)';
  g.fillRect(0, 0, 4, s);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 微水泥地面：细噪点 + 极淡的光斑 */
function floorTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#ded9cd';
  g.fillRect(0, 0, s, s);
  const img = g.getImageData(0, 0, s, s);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 9;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 40);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* 展签 */
function labelTexture(title, meta, no, dim) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = 680;
  const ch = 210;
  const c = document.createElement('canvas');
  c.width = cw * dpr;
  c.height = ch * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = dim ? 'rgba(70,62,50,.34)' : 'rgba(52,46,37,.9)';
  g.font = '500 26px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  g.fillText(title, 0, 52);
  g.fillStyle = dim ? 'rgba(70,62,50,.24)' : 'rgba(52,46,37,.46)';
  g.font = '400 20px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  g.fillText(meta, 0, 94);
  g.fillStyle = 'rgba(52,46,37,.26)';
  g.font = '400 18px "Cormorant Garamond",Georgia,serif';
  g.fillText(no, 0, 132);
  g.strokeStyle = dim ? 'rgba(70,62,50,.16)' : 'rgba(52,46,37,.2)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 150);
  g.lineTo(28, 150);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

function reservedTexture(tint) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = 720;
  const ch = 540;
  const c = document.createElement('canvas');
  c.width = cw * dpr;
  c.height = ch * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = '#FBF8F1';
  g.fillRect(0, 0, cw, ch);
  g.strokeStyle = 'rgba(186,160,112,.42)';
  g.lineWidth = 1;
  g.strokeRect(13.5, 13.5, cw - 27, ch - 27);
  g.textAlign = 'center';
  g.fillStyle = 'rgba(150,135,112,.4)';
  g.font = '400 13px "Cormorant Garamond",Georgia,serif';
  g.fillText('N E X T   P R O J E C T', cw / 2, ch / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function shadowTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, s * 0.06, s / 2, s / 2, s * 0.5);
  grad.addColorStop(0, 'rgba(90,78,60,.42)');
  grad.addColorStop(0.55, 'rgba(90,78,60,.16)');
  grad.addColorStop(1, 'rgba(90,78,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 天窗漏下的光斑 */
function poolTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,248,228,.85)');
  grad.addColorStop(0.45, 'rgba(255,246,222,.32)');
  grad.addColorStop(1, 'rgba(255,246,222,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 地面树影：一团团柔和的暗斑 */
function leafShadowTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  g.clearRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 12 + Math.random() * 46;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(126,112,88,0.34)');
    grad.addColorStop(0.6, 'rgba(126,112,88,0.12)');
    grad.addColorStop(1, 'rgba(126,112,88,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 一盆极简盆景：陶盆 + 枝干 + 几团叶 */
function makeBonsai() {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 0.9 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.27, 0.34, 20), potMat);
  pot.position.y = 0.17;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20),
    new THREE.MeshStandardMaterial({ color: 0x4a3f33, roughness: 1 })
  );
  soil.position.y = 0.345;
  g.add(soil);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.055, 0.95, 8), trunkMat);
  trunk.position.set(0.02, 0.82, 0);
  trunk.rotation.z = -0.16;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x53603f, roughness: 0.95, flatShading: true });
  const leafPos = [
    [-0.16, 1.28, 0.02, 0.3],
    [0.16, 1.34, -0.06, 0.26],
    [0.02, 1.46, 0.08, 0.22],
    [-0.05, 1.18, -0.14, 0.2]
  ];
  leafPos.forEach(function (p2) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(p2[3], 0), leafMat);
    leaf.position.set(p2[0], p2[1], p2[2]);
    leaf.scale.y = 0.62;
    g.add(leaf);
  });

  return g;
}

function brandWallTexture(theme) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = 1400;
  const H = 800;
  const c = document.createElement('canvas');
  c.width = W * dpr;
  c.height = H * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';

  const dark = theme === 'dark';
  const main = dark ? '#d8bb84' : '#8a6f3e';
  const line2 = dark ? '#cbb07d' : '#96793f';
  const sub = dark ? 'rgba(201,169,106,.55)' : 'rgba(138,111,62,.52)';

  g.fillStyle = main;
  g.font = '400 88px "Songti SC","Noto Serif SC",STSong,"SimSun",serif';
  g.fillText('希望您的想法，', W / 2, 268);
  g.fillStyle = line2;
  g.fillText('与成果，也留于此处。', W / 2, 372);

  g.fillStyle = sub;
  g.font = '400 19px "Cormorant Garamond",Georgia,serif';
  g.fillText('E V E R Y   I D E A   D E S E R V E S   I T S   O W N   S P A C E .', W / 2, 456);

  g.fillStyle = sub;
  g.font = '400 22px "PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  g.fillText('每一种想法，都值得拥有自己的空间。', W / 2, 500);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function charTexture(ch, theme) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const S = 160;
  const c = document.createElement('canvas');
  c.width = S * dpr;
  c.height = S * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.clearRect(0, 0, S, S);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = theme === 'dark' ? '#c9a96a' : '#8a6f3e';
  g.font = '400 118px "Songti SC","Noto Serif SC",STSong,"SimSun",serif';
  g.fillText(ch, S / 2, S / 2 + 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function imageTexture(src) {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(src, t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.minFilter = THREE.LinearFilter;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- 场景 ---------- */
function createGallery(items, host) {
  /* 一圈是 7 个位，走两圈：画框循环挂，走廊上一直有东西看 */
  const baseCount = Math.max(MIN_SLOTS, items.length);

  const totalSlots = 36;
  const slots = [];
  for (let i = 0; i < totalSlots; i++) {
    const k = i % baseCount;
    const it = items[k];
    slots.push(it
      ? { item: it, reserved: false, colorIdx: k }
      : { reserved: true, colorIdx: k });
  }

  const aLast = CURVE.frameA0 + (totalSlots - 1) * CURVE.frameStep;
  const aEnd = Math.max(aLast + 0.085, CURVE.aEnd);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.fog);
  scene.fog = new THREE.Fog(PALETTE.fog, 13, 42);

  const camera = new THREE.PerspectiveCamera(62, host.clientWidth / host.clientHeight, 0.1, 220);
  const c0 = centerAt(CURVE.aStart);
  camera.position.set(c0.x, CURVE.frameY, c0.z);
  const c1 = centerAt(CURVE.aStart + 0.08);
  camera.lookAt(c1.x, CURVE.frameY * 0.97, c1.z);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(host.clientWidth, host.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  host.appendChild(renderer.domElement);

  const halfW = CURVE.width / 2;
  const steps = 72;

  /* ---------- 环境光照（程序生成的 PMREM，给材质真实反射） ---------- */
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xece6d8);
  const envCeil = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0xfffaf0 })
  );
  envCeil.position.set(0, 12, 0);
  envCeil.rotation.x = Math.PI / 2;
  envScene.add(envCeil);
  const envFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0x9c968a })
  );
  envFloor.position.set(0, -4, 0);
  envFloor.rotation.x = -Math.PI / 2;
  envScene.add(envFloor);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();

  /* ---------- 材质 ---------- */
  const floorMap = floorTexture();
  const floorMat = new THREE.MeshBasicMaterial({ map: floorMap });
  const wallMat = new THREE.MeshBasicMaterial({ map: wallTexture() });
  const ceilMat = new THREE.MeshBasicMaterial({ color: PALETTE.ceiling });

  /* ---------- 地面 / 天花板 / 墙 ---------- */
  const floorGeo = ribbonGeometry(CURVE.aStart, aEnd, steps, halfW, 0);

  /* unlit 方案：不再需要实时反射和 SSAO，光影全部画在贴图里 */
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = 0.002;
  scene.add(floor);

  const ceiling = new THREE.Mesh(ribbonGeometry(CURVE.aStart, aEnd, steps, halfW, CURVE.height), ceilMat);
  scene.add(ceiling);

  const wallL = new THREE.Mesh(wallGeometry(CURVE.aStart, aEnd, steps, halfW, -1), wallMat);
  const wallR = new THREE.Mesh(wallGeometry(CURVE.aStart, aEnd, steps, halfW, 1), wallMat);
  scene.add(wallL, wallR);

  /* 尽头墙：沿弧线末端切一刀 */
  const endC = centerAt(aEnd);
  const endN = normalAt(aEnd);
  const endT = new THREE.Vector3(Math.sin(aEnd), 0, -Math.cos(aEnd));
  const endWallGeo = new THREE.PlaneGeometry(CURVE.width, CURVE.height);
  const endTex = wallTexture();
  endTex.repeat.set(3.4, 1);
  endTex.wrapS = THREE.RepeatWrapping;
  const endMat = new THREE.MeshBasicMaterial({ map: endTex, color: 0xe4ded1 });
  const endWall = new THREE.Mesh(endWallGeo, endMat);
  endWall.position.set(endC.x, CURVE.height / 2, endC.z);
  endWall.lookAt(endC.x - endT.x * 10, CURVE.height / 2, endC.z - endT.z * 10);
  endWall.visible = false;
  scene.add(endWall);

  /* 踢脚线：墙脚一条细带，让地面与墙有分界 */
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0xded7c8, roughness: 0.92 });
  [-1, 1].forEach(side => {
    const skirt = new THREE.Mesh(wallGeometry(CURVE.aStart, aEnd, steps, halfW - 0.004, side), skirtMat);
    skirt.scale.y = 0.024;
    scene.add(skirt);
  });

  /* 地面树影：几片斑驳的暗影，配合天窗光斑 */
  /* unlit 下不再叠树影（会变成一块灰），光影直接长在地板贴图里 */

  /* ---------- 天窗 ---------- */
  const skylightMat = new THREE.MeshBasicMaterial({ map: skylightTexture(), color: 0xfffdf6 });
  const skylight = new THREE.Mesh(
    ribbonGeometry(CURVE.aStart + 0.02, aEnd - 0.05, steps, 0.62, CURVE.height - 0.012),
    skylightMat
  );
  scene.add(skylight);

  /* 天窗的框：两条细边 */
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.85 });
  [-0.66, 0.66].forEach(off => {
    const strip = new THREE.Mesh(
      ribbonGeometry(CURVE.aStart + 0.02, aEnd - 0.05, steps, 0.035, CURVE.height - 0.008),
      frameMat
    );
    /* 把整条细带平移到指定偏移 */
    strip.geometry.translate(0, 0, 0);
    strip.position.set(0, 0, 0);
    scene.add(strip);
  });

  /* 地面上沿天窗落下的光斑 */
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTexture(),
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  for (let i = 0; i < totalSlots + 2; i++) {
    const a = CURVE.frameA0 - 0.02 + i * CURVE.frameStep;
    const p = centerAt(a);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.9), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(p.x, 0.012, p.z);
    scene.add(pool);
  }

  /* 墙顶洗墙灯带 */
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xfff3de, transparent: true, opacity: 0.85 });
  [-1, 1].forEach(side => {
    const strip = new THREE.Mesh(
      wallGeometry(CURVE.aStart + 0.02, aEnd - 0.05, steps, halfW - 0.012, side),
      stripMat
    );
    /* 只保留顶部一小段：用缩放裁切不方便，改成一条细带 */
    strip.scale.y = 0.028;
    strip.position.y = CURVE.height - 0.1;
    scene.add(strip);
  });

  /* ---------- 灯光 ---------- */
  scene.add(new THREE.AmbientLight(0xfffdf6, 0.2));
  scene.add(new THREE.HemisphereLight(0xffffff, 0xefe9dd, 0.62));

  const key = new THREE.DirectionalLight(0xfff6e8, 0.75);
  key.position.set(-4, 6, -4);
  key.castShadow = false;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 28;
  key.shadow.bias = -0.0015;
  key.shadow.radius = 3;
  scene.add(key);

  /* 沿弧线的天窗点光 */
  const lightCount = totalSlots + 3;
  for (let i = 0; i < lightCount; i++) {
    const a = CURVE.aStart + 0.04 + i * (aEnd - CURVE.aStart - 0.08) / Math.max(1, lightCount - 1);
    const p = centerAt(a);
    const l = new THREE.PointLight(0xfff2dc, 0.34, 10, 2);
    l.position.set(p.x, CURVE.height - 0.45, p.z);
    scene.add(l);
  }

  /* ---------- 画框 ---------- */
  const frames = [];
  const pickables = [];
  const reservedTexes = SLOT_COLORS.map(c => reservedTexture(c.tint));
  const reservedTex = reservedTexes[0];
  const shadowTex = shadowTexture();

  slots.forEach((slot, i) => {
    const reserved = slot.reserved;
    const it = slot.item;
    const { w, h } = reserved ? { w: 2.16, h: 1.62 } : frameSize(it.frame);
    const side = i % 2 === 0 ? -1 : 1;
    const a = CURVE.frameA0 + i * CURVE.frameStep;
    const p = centerAt(a);
    const n = normalAt(a);

    const g = new THREE.Group();
    g.position.set(
      p.x + n.x * side * (halfW - 0.055),
      CURVE.frameY,
      p.z + n.z * side * (halfW - 0.055)
    );
    const target = centerAt(a + 0.0001);
    g.lookAt(target.x, CURVE.frameY, target.z);
    g.userData.reserved = reserved;
    g.userData.index = i;
    g.userData.a = a;
    if (!reserved) g.userData.caseId = it.id;

    /* 墙面软阴影 */
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.6, h + 0.6),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.3, depthWrite: false })
    );
    shadow.position.set(0, -0.03, -0.012);
    g.add(shadow);

    /* 外框 */
    const tone = SLOT_COLORS[slot.colorIdx % SLOT_COLORS.length];
    const borderMat = new THREE.MeshStandardMaterial({
      color: tone.frame,
      roughness: 0.74,
      metalness: 0.03
    });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.06), borderMat));

    /* 香槟金内边 */
    const champagne = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.075, h + 0.075),
      new THREE.MeshStandardMaterial({ color: PALETTE.champagne, roughness: 0.42, metalness: 0.55 })
    );
    champagne.position.z = 0.031;
    g.add(champagne);

    /* 卡纸 */
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.03, h + 0.03),
      new THREE.MeshStandardMaterial({ color: tone.mat, roughness: 0.94 })
    );
    mat.position.z = 0.034;
    g.add(mat);

    /* 画面 */
    let art;
    if (reserved) {
      art = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: reservedTexes[slot.colorIdx % reservedTexes.length], toneMapped: false })
      );
      art.userData.reserved = true;
    } else {
      art = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: imageTexture(it.desktop || it.cover), toneMapped: false })
      );
      art.userData.caseId = it.id;
    }
    art.position.z = 0.036;
    g.add(art);
    pickables.push(art);

    /* 展签 */
    const labelTex = reserved
      ? labelTexture('NEXT PROJECT', '预留展示位', '—', true)
      : labelTexture(it.title, [it.industry, it.year].filter(Boolean).join(' · '), it.no || '', false);
    const labelW = Math.min(w * 0.94, 1.5);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(labelW, labelW * (210 / 680)),
      new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, toneMapped: false })
    );
    label.position.set(0, -(h / 2) - 0.27, 0.03);
    g.add(label);

    g.traverse(function (o2) { if (o2.isMesh) o2.castShadow = true; });
    g.userData.borderMat = borderMat;
    g.userData.defaultColor = reserved ? PALETTE.oak : PALETTE.oakDeep;
    scene.add(g);
    frames.push(g);
  });

  /* ---------- 尽头品牌文字墙 ---------- */
  const wallGroup = new THREE.Group();
  const wc = centerAt(aEnd - 0.0015);
  const wt = new THREE.Vector3(Math.sin(aEnd), 0, -Math.cos(aEnd));
  wallGroup.position.set(wc.x, CURVE.height * 0.53, wc.z);
  wallGroup.lookAt(wc.x - wt.x * 20, CURVE.height * 0.53, wc.z - wt.z * 20);

  /* 尽头一层很淡的暖光，避免端墙发死 */
  const endGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 3.3),
    new THREE.MeshBasicMaterial({
      map: poolTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  endGlow.position.set(0, 0, -0.05);
  wallGroup.add(endGlow);

  const brandLight = brandWallTexture('light');
  const brandDark = brandWallTexture('dark');
  const brandMat = new THREE.MeshBasicMaterial({
    map: brandLight,
    transparent: true,
    depthWrite: false,
    opacity: 0
  });
  wallGroup.add(new THREE.Mesh(new THREE.PlaneGeometry(6.3, 3.9), brandMat));

  /* 心跳汉字装置 */
  const ENTER_CHARS = '开始你的专属空间'.split('');
  const ENTER_LAYOUT = [
    { x: -1.14, y: 0.05, z: 0.02, s: 0.30 },
    { x: -0.83, y: -0.06, z: -0.01, s: 0.27 },
    { x: -0.52, y: 0.07, z: 0.03, s: 0.31 },
    { x: -0.22, y: -0.04, z: -0.02, s: 0.26 },
    { x: 0.08, y: 0.06, z: 0.01, s: 0.29 },
    { x: 0.39, y: -0.06, z: -0.03, s: 0.28 },
    { x: 0.70, y: 0.04, z: 0.02, s: 0.30 },
    { x: 1.01, y: -0.04, z: -0.01, s: 0.27 }
  ];

  const enterGroup = new THREE.Group();
  enterGroup.position.set(0, -1.02, 0.014);
  wallGroup.add(enterGroup);

  const enterChars = [];
  const rnd = (a, b) => a + Math.random() * (b - a);

  ENTER_CHARS.forEach((ch, i) => {
    const cfg = ENTER_LAYOUT[i];
    const texLight = charTexture(ch, 'light');
    const texDark = charTexture(ch, 'dark');
    const mat2 = new THREE.MeshBasicMaterial({
      map: texLight,
      transparent: true,
      depthWrite: false,
      opacity: 0
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.s * 1.16, cfg.s * 1.16), mat2);
    mesh.position.set(cfg.x, cfg.y, cfg.z);
    mesh.userData = {
      baseX: cfg.x,
      baseY: cfg.y,
      baseZ: cfg.z,
      mat: mat2,
      texLight,
      texDark,
      phase: rnd(0, Math.PI * 2),
      floatSpeed: rnd(0.34, 0.66),
      floatAmpY: rnd(0.008, 0.019),
      floatAmpX: rnd(0.004, 0.011),
      breatheSpeed: rnd(0.18, 0.44),
      pulseWeight: rnd(0.58, 1.0),
      appearAt: 35 + i * 1.5
    };
    enterGroup.add(mesh);
    enterChars.push(mesh);
  });

  const hitMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const hitPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.05), hitMat);
  hitPlane.position.set(0, 0, 0.01);
  hitPlane.userData.action = 'contact';
  enterGroup.add(hitPlane);
  pickables.push(hitPlane);

  scene.add(wallGroup);

  /* ---------- 后处理：SSAO + 输出 ---------- */
  renderer.toneMapping = THREE.NoToneMapping;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const ssao = new SSAOPass(scene, camera, host.clientWidth, host.clientHeight);
  ssao.kernelRadius = 0.85;
  ssao.minDistance = 0.0015;
  ssao.maxDistance = 0.12;
  ssao.output = SSAOPass.OUTPUT.Default;
  composer.addPass(ssao);
  composer.addPass(new OutputPass());

  const camEndA = aEnd - 0.055;

  return {
    scene, camera, renderer, composer, ssao, frames, pickables, camEndA, totalSlots,
    mats: { floorMat, wallMat, ceilMat, endMat },
    wall: { brandMat, brandLight, brandDark, aEnd, enterChars, enterGroup }
  };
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

  const { scene, camera, renderer, frames, pickables, camEndA } = ctx;
  const composer = ctx.composer;
  const ssao = ctx.ssao;
  section.classList.add('is-3d');

  const totalEl = document.querySelector('.gallery__count span');
  if (totalEl) totalEl.textContent = ' / ' + String(ctx.totalSlots).padStart(2, '0');

  const state = {
    target: 0,
    progress: 0,
    raf: 0,
    running: false,
    visible: false,
    focused: false,
    focusIndex: -1,
    camFrom: new THREE.Vector3(),
    camTo: new THREE.Vector3(),
    lookFrom: new THREE.Vector3(),
    lookTo: new THREE.Vector3(),
    focusT: 0,
    focusDur: 0.9
  };

  const idxEl = document.getElementById('gallery-idx');
  const tickEls = Array.prototype.slice.call(document.querySelectorAll('.gallery__ticks i'));
  let lastIdx = -1;
  let lastFrameTime = 0;
  let elapsed = 0;

  const reduceMotion = document.documentElement.classList.contains('reduce-motion') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const mouseNDC = { x: 0, y: 0, on: false };

  const EASE = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function smoothstep(a, b, x) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function heartbeat(t) {
    const cycle = 2.25;
    const p = (t % cycle) / cycle;
    const p1 = Math.exp(-Math.pow((p - 0.055) / 0.042, 2));
    const p2 = Math.exp(-Math.pow((p - 0.185) / 0.05, 2)) * 0.66;
    return Math.max(p1, p2);
  }

  function updateHud(p) {
    const cam = p * (ctx.totalSlots - 1);
    const idx = Math.min(Math.max(Math.round(cam) + 1, 1), ctx.totalSlots);
    if (idxEl && idx !== lastIdx) {
      idxEl.textContent = String(idx).padStart(2, '0');
      lastIdx = idx;
    }
    for (let i = 0; i < tickEls.length; i++) {
      const f = Math.min(1, Math.max(0, cam - i));
      tickEls[i].setProperty ? 0 : 0;
      tickEls[i].style.setProperty('--fill', f.toFixed(3));
    }
  }

  function placeCamera(p) {
    const a = CURVE.aStart + (camEndA - CURVE.aStart) * p;
    const c = centerAt(a);
    const n = normalAt(a);
    /* 机位略偏向一侧并略微俯视：画面有纵深，地板从下方扫进来 */
    camera.position.set(c.x - n.x * 0.6, CURVE.frameY + 0.28, c.z - n.z * 0.6);
    const look = centerAt(a + 0.075);
    camera.lookAt(look.x - n.x * 1.0, CURVE.frameY * 1.34, look.z - n.z * 1.0);
    return a;
  }

  /* 尽头文字 */
  function updateWall() {
    const w = ctx.wall;
    if (!w) return;
    const camA = CURVE.aStart + (camEndA - CURVE.aStart) * state.progress;
    const distA = Math.max(0, w.aEnd - camA);
    const dist = distA * CURVE.R;
    const tt = Math.min(1, Math.max(0, (dist - 40) / (14 - 40)));
    const visWall = tt * tt * (3 - 2 * tt);
    w.brandMat.opacity = visWall;

    const chars = w.enterChars;
    if (!chars || !chars.length) return;

    const time = reduceMotion ? 0 : elapsed;
    const pulse = reduceMotion ? 0 : heartbeat(elapsed);

    for (let i = 0; i < chars.length; i++) {
      const m = chars[i];
      const u = m.userData;
      const vis = smoothstep(u.appearAt, u.appearAt - 15, dist);
      if (vis < 0.004) { m.visible = false; continue; }
      m.visible = true;

      const fy = Math.sin(time * u.floatSpeed + u.phase) * u.floatAmpY;
      const fx = Math.cos(time * u.floatSpeed * 0.82 + u.phase * 1.3) * u.floatAmpX;
      const fz = Math.sin(time * u.floatSpeed * 0.55 + u.phase * 0.7) * 0.007;
      const breathe = 0.5 + 0.5 * Math.sin(time * u.breatheSpeed + u.phase * 1.9);
      const beat = pulse * u.pulseWeight;

      let op = vis * (0.28 + 0.3 * breathe + 0.54 * beat);
      let ox = 0;
      let oy = 0;

      if (mouseNDC.on && !reduceMotion) {
        const v = m.position.clone().project(camera);
        const dx = v.x - mouseNDC.x;
        const dy = v.y - mouseNDC.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const near = Math.max(0, 1 - d / 0.4);
        if (near > 0) {
          op = Math.min(1, op + near * near * 0.55);
          ox = dx * near * 0.014;
          oy = dy * near * 0.01;
        }
      }

      m.position.set(u.baseX + fx + ox, u.baseY + fy + oy, u.baseZ + fz);
      u.mat.opacity = Math.min(1, op);
      const sc = 1 + beat * 0.09;
      m.scale.set(sc, sc, 1);
      m.rotation.z = Math.sin(time * u.floatSpeed * 0.6 + u.phase) * 0.012;
    }
  }

  function readProgress() {
    const rect = section.getBoundingClientRect();
    const range = section.offsetHeight - window.innerHeight;
    state.target = range > 0 ? Math.min(1, Math.max(0, -rect.top / range)) : 0;
  }

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    if (ssao) ssao.setSize(w, h);
  }

  function tick(now) {
    state.raf = 0;
    if (!state.visible || document.body.classList.contains('is-locked')) {
      state.running = false;
      return;
    }
    state.running = true;

    const t = typeof now === 'number' ? now : performance.now();
    if (!lastFrameTime) lastFrameTime = t;
    const dt = Math.min((t - lastFrameTime) / 1000, 0.12);
    lastFrameTime = t;
    elapsed += dt;

    if (state.focused) {
      state.focusT = Math.min(1, state.focusT + dt / state.focusDur);
      const e = EASE(state.focusT);
      camera.position.lerpVectors(state.camFrom, state.camTo, e);
      const look = new THREE.Vector3().lerpVectors(state.lookFrom, state.lookTo, e);
      camera.lookAt(look);
    } else {
      state.progress += (state.target - state.progress) * 0.08;
      if (Math.abs(state.target - state.progress) < 0.0004) state.progress = state.target;
      placeCamera(state.progress);
      updateHud(state.progress);
    }

    updateWall();
    renderer.render(scene, camera);
    state.raf = requestAnimationFrame(tick);
  }

  function start() {
    if (state.running || !state.visible) return;
    state.running = true;
    state.raf = requestAnimationFrame(tick);
  }

  function focusFrame(index, openAfter) {
    const g = frames[index];
    if (!g || g.userData.reserved) return false;

    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    const to = g.position.clone().add(normal.multiplyScalar(3.3));
    to.y = CURVE.frameY;

    state.camFrom.copy(camera.position);
    state.camTo.copy(to);
    state.lookFrom.set(
      camera.position.x + Math.sin(camera.rotation.y) * 10,
      CURVE.frameY * 0.97,
      camera.position.z + Math.cos(camera.rotation.y) * 10
    );
    state.lookTo.copy(g.position);
    state.focusT = 0;
    state.focused = true;
    state.focusIndex = index;

    if (openAfter) {
      setTimeout(() => {
        if (state.focused) {
          document.dispatchEvent(new CustomEvent('ling:open-case', { detail: { id: g.userData.caseId } }));
        }
      }, Math.round(state.focusDur * 1000) + 60);
    }
    return true;
  }

  function unfocus() {
    if (!state.focused) return;
    state.focused = false;
    state.focusIndex = -1;
    state.progress = state.target;
  }

  /* 用矩形求交判断可见性：IntersectionObserver 在滚动被 CSS smooth 打断时
     回调会滞后，这里直接按 getBoundingClientRect 判定，更可靠 */
  function syncVisible() {
    const r = section.getBoundingClientRect();
    /* 留 120px 余量：只露出窄窄一条时不值得启动 3D 渲染 */
    const inside = r.bottom > 120 && r.top < window.innerHeight - 120;
    if (inside === state.visible) return;
    state.visible = inside;
    renderer.domElement.style.visibility = inside ? 'visible' : 'hidden';
    if (inside) start();
  }
  syncVisible();
  window.addEventListener('scroll', syncVisible, { passive: true });

  window.addEventListener('scroll', readProgress, { passive: true });
  window.addEventListener('resize', () => { resize(); readProgress(); });
  readProgress();

  /* ---------- 拾取 / 悬停 ---------- */
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let hovered = null;

  function pick(e) {
    const el = renderer.domElement;
    const rect = el.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(pickables, false)[0];
  }

  function groupOf(obj) {
    let g = obj;
    while (g && !g.userData.borderMat) g = g.parent;
    return g;
  }

  function setHover(g) {
    if (hovered === g) return;
    if (hovered && hovered.userData.borderMat) {
      hovered.userData.borderMat.color.setHex(hovered.userData.defaultColor);
    }
    hovered = g;
    if (hovered && hovered.userData.borderMat) {
      hovered.userData.borderMat.color.setHex(
        hovered.userData.reserved ? PALETTE.oakHover : 0x8f7a5e
      );
    }
  }

  /* ---------- 拖动 ---------- */
  let dragging = false;
  let dragStartY = 0;
  let dragStartScroll = 0;

  renderer.domElement.addEventListener('pointerdown', e => {
    downX = e.clientX;
    downY = e.clientY;
    dragging = true;
    dragStartY = e.clientY;
    dragStartScroll = window.scrollY;
    renderer.domElement.setPointerCapture && renderer.domElement.setPointerCapture(e.pointerId);
  });

  renderer.domElement.addEventListener('pointermove', e => {
    if (dragging) {
      const dy = e.clientY - dragStartY;
      window.scrollTo(0, dragStartScroll - dy * 2.4);
      return;
    }
    const rect2 = renderer.domElement.getBoundingClientRect();
    mouseNDC.x = ((e.clientX - rect2.left) / rect2.width) * 2 - 1;
    mouseNDC.y = -((e.clientY - rect2.top) / rect2.height) * 2 + 1;
    mouseNDC.on = true;

    const hit = pick(e);
    if (hit && hit.object.userData.action === 'contact') {
      renderer.domElement.style.cursor = 'pointer';
      setHover(null);
    } else if (hit && hit.object.userData.caseId) {
      renderer.domElement.style.cursor = 'pointer';
      setHover(groupOf(hit.object));
    } else if (hit && hit.object.userData.reserved) {
      renderer.domElement.style.cursor = 'default';
      setHover(groupOf(hit.object));
    } else {
      renderer.domElement.style.cursor = 'default';
      setHover(null);
    }
  });

  renderer.domElement.addEventListener('pointerup', e => {
    dragging = false;
    if (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8) return;
    const hit = pick(e);
    if (hit && hit.object.userData.action === 'contact') {
      if (ctx.wall && ctx.wall.brandMat.opacity > 0.18) {
        document.dispatchEvent(new CustomEvent('ling:goto-contact'));
      }
      return;
    }
    if (hit && hit.object.userData.caseId) {
      const g = groupOf(hit.object);
      focusFrame(g.userData.index, true);
    }
  });

  renderer.domElement.addEventListener('pointerleave', () => { dragging = false; mouseNDC.on = false; });

  /* ---------- 键盘 ---------- */
  window.addEventListener('keydown', e => {
    if (document.querySelector('#detail-dialog[open]') || document.querySelector('#search-dialog[open]')) return;
    if (!state.visible) return;
    const step = 1 / Math.max(1, ctx.totalSlots - 1);

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (state.focused) {
        const next = state.focusIndex + 1;
        if (next < frames.length && !frames[next].userData.reserved) focusFrame(next, false);
      } else {
        state.target = Math.min(1, state.target + step);
        window.scrollBy({ top: section.offsetHeight * step * 0.92, behavior: 'smooth' });
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (state.focused) {
        const prev = state.focusIndex - 1;
        if (prev >= 0 && !frames[prev].userData.reserved) focusFrame(prev, false);
      } else {
        state.target = Math.max(0, state.target - step);
        window.scrollBy({ top: -section.offsetHeight * step * 0.92, behavior: 'smooth' });
      }
    } else if (e.key === 'Escape' && state.focused) {
      unfocus();
    }
  });

  document.addEventListener('ling:close-case', unfocus);

  /* 详情弹窗打开时暂停渲染，关掉后再续 */
  new MutationObserver(() => {
    if (!document.body.classList.contains('is-locked') && state.visible) start();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(state.raf);
      state.raf = 0;
      state.running = false;
    } else if (state.visible) {
      start();
    }
  });

  /* ---------- 深色 ---------- */
  const mats = ctx.mats;
  const wallBase = mats.wallMat.color.getHex();
  const floorBase = mats.floorMat.color.getHex();
  const ceilBase = mats.ceilMat.color.getHex();

  function syncTheme() {
    const dark = document.body.dataset.mode === 'dark';
    scene.background.setHex(dark ? 0x11100e : PALETTE.fog);
    scene.fog.color.setHex(dark ? 0x11100e : PALETTE.fog);
    scene.fog.near = dark ? 6 : 13;
    scene.fog.far = dark ? 28 : 42;
    mats.wallMat.color.setHex(dark ? 0x1b1a17 : wallBase);
    mats.floorMat.color.setHex(dark ? 0x141311 : floorBase);
    mats.ceilMat.color.setHex(dark ? 0x100f0d : ceilBase);
    if (ctx.wall) {
      ctx.wall.brandMat.map = dark ? ctx.wall.brandDark : ctx.wall.brandLight;
      ctx.wall.brandMat.needsUpdate = true;
      ctx.wall.enterChars.forEach(function (m) {
        m.material.map = dark ? m.userData.texDark : m.userData.texLight;
        m.material.needsUpdate = true;
      });
    }
  }
  syncTheme();
  new MutationObserver(syncTheme).observe(document.body, { attributes: true, attributeFilter: ['data-mode'] });

  resize();
  placeCamera(0);
  renderer.render(scene, camera);
  start();

  window.__gallery3d = { scene, camera, renderer, frames, state, totalSlots: ctx.totalSlots, focusFrame, unfocus, syncVisible: syncVisible };
}

if (shouldRun()) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
