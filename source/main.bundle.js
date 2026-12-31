/* =========================================================================
 *  2027 · 湖边烟花  —  Three.js 单页互动场景
 *  控制: 鼠标拖动=转视角 | WASD/方向键=走 | Shift=跑 | Space=跳
 *        V=第一/第三人称 | E=靠近车后上下车 | 单击地面=放烟花 | F=终场
 *        (手机: 左下摇杆 + 底部按钮；点击画面=放烟花)
 *  调试: ?demo 跳过开场并自动放 | ?burst 固定位置爆 | ?finale 直接跑终场
 *        ?lake 站湖边 | ?fp 第一人称 | ?car 上车
 *  改内容: 只改下面 CONFIG 的 name / line 两个字段即可
 * ========================================================================= */

import * as THREE from './vendor/three.module.js';
import { EffectComposer } from './vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/jsm/postprocessing/OutputPass.js';
import { Reflector } from './vendor/jsm/objects/Reflector.js';

/* ====== 交付内容：在这里改名字和结尾那句话 ====== */
const NAME = '2027';
const LINE = '新年快乐';

/* 可调参数（想改手感/画面时动这里） */
const TUNING = {
  clickFinaleAt: 7,        // 连点几次触发终场
  finaleHeart: true,       // 终场是否以一颗心形烟花收尾
  finaleRockets: 28,       // 终场火箭数（手机会折半）
  meteorEvery: [9, 18],    // 流星间隔秒数范围
  burstY: [38, 72],        // 烟花爆炸高度范围
  playerSpeed: 8,
  runSpeed: 14,
  camDist: 8.6,
  camLift: 5.9,
};
const IS_MOBILE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || innerWidth < 700;

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x070b16, 0.0032);
const camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 68 : 58, innerWidth / innerHeight, 0.1, 3000);

/* ---------- sky ---------- */
const skyGeo = new THREE.SphereGeometry(1400, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { top: { value: new THREE.Color(0x03040c) }, mid: { value: new THREE.Color(0x0a1730) }, bot: { value: new THREE.Color(0x241a24) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; void main(){ float h = normalize(vP).y; vec3 c = h>0. ? mix(mid, top, pow(h,0.65)) : mix(mid, bot, pow(-h,0.5)*0.8); gl_FragColor = vec4(c,1.); }'
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

/* stars */
const starCount = 1200;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const r = 900 + Math.random() * 300, t = Math.random() * Math.PI * 2, p = Math.acos(2 * Math.random() - 1);
  starPos[i*3] = r * Math.sin(p) * Math.cos(t);
  starPos[i*3+1] = Math.abs(r * Math.cos(p)) + 40;
  starPos[i*3+2] = r * Math.sin(p) * Math.sin(t);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xbfd0ff, size: 2.0, sizeAttenuation: false, map: starTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8, fog: false }));
scene.add(stars);

/* ---------- ground ---------- */
const groundMat = new THREE.MeshStandardMaterial({ color: 0x18271d, roughness: 0.95, metalness: 0 });
const ground = new THREE.Mesh(new THREE.CircleGeometry(620, 64), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = false;
scene.add(ground);

/* path ring */
const pathMat = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.75 });
const path = new THREE.Mesh(new THREE.RingGeometry(46, 58, 96), pathMat);
path.rotation.x = -Math.PI / 2; path.position.y = 0.02;
scene.add(path);

/* lake (mirror) */
const lake = new Reflector(new THREE.CircleGeometry(150, 64), {
  clipBias: 0.003, textureWidth: 1024, textureHeight: 1024, color: 0x4a627e
});
lake.rotation.x = -Math.PI / 2;
lake.position.set(0, 0.03, -235);
scene.add(lake);
const lakeTint = new THREE.Mesh(new THREE.CircleGeometry(150, 64), new THREE.MeshBasicMaterial({ color: 0x04070d, transparent: true, opacity: 0.12 }));
lakeTint.rotation.x = -Math.PI / 2; lakeTint.position.set(0, 0.06, -235);
scene.add(lakeTint);
const rippleMat = new THREE.ShaderMaterial({
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  uniforms: { t: { value: 0 }, c: { value: new THREE.Color(0x9fc2ff) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec2 vUv; uniform float t; uniform vec3 c; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } void main(){ vec2 uv = vUv * vec2(14.0, 40.0); float w = n(vec2(uv.x * 0.5, uv.y + t * 0.6)) * 0.55 + n(vec2(uv.x * 1.3, uv.y * 2.0 + t * 1.1)) * 0.45; float e = smoothstep(0.0, 0.18, vUv.x) * smoothstep(0.0, 0.18, 1.0 - vUv.x) * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.18, 1.0 - vUv.y); float a = smoothstep(0.52, 0.9, w) * 0.3 * e; gl_FragColor = vec4(c * a, a); }'
});
const ripples = new THREE.Mesh(new THREE.CircleGeometry(150, 64), rippleMat);
ripples.rotation.x = -Math.PI / 2; ripples.position.set(0, 0.08, -235);
scene.add(ripples);

/* lakeside railing */
const railMat = new THREE.MeshStandardMaterial({ color: 0x241d16, roughness: 0.9 });
for (let k = -12; k <= 12; k++) {
  const a = k * 0.085;
  const px = Math.sin(a) * 150.6, pz = -235 + Math.cos(a) * 150.6;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.15, 6), railMat);
  post.position.set(px, 0.57, pz); scene.add(post);
  if (k < 12) {
    const a2 = (k + 1) * 0.085;
    const qx = Math.sin(a2) * 150.6, qz = -235 + Math.cos(a2) * 150.6;
    const len = Math.hypot(qx - px, qz - pz);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), railMat);
    bar.position.set((px + qx) / 2, 1.1, (pz + qz) / 2);
    bar.lookAt(qx, 1.1, qz);
    scene.add(bar);
  }
}

const shore = new THREE.Mesh(new THREE.RingGeometry(150, 159, 96), new THREE.MeshStandardMaterial({ color: 0x232b3a, roughness: 0.92 }));
shore.rotation.x = -Math.PI / 2; shore.position.set(0, 0.05, -235); scene.add(shore);
for (let k = -4; k <= 3; k++) {
  const a = (k + 0.5) * 0.19;
  const lx = Math.sin(a) * 155, lz = -235 + Math.cos(a) * 155;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8, 6), railMat); pole.position.set(lx, 4, lz); scene.add(pole);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); bulb.position.set(lx, 8.3, lz); scene.add(bulb);
  if (!IS_MOBILE) { const pl = new THREE.PointLight(0xffc987, 30, 90, 2); pl.position.set(lx, 8.2, lz); scene.add(pl); }
}

/* ---------- buildings with windows ---------- */
function windowTexture(seed) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#0a0e18'; x.fillRect(0, 0, 64, 128);
  for (let gy = 0; gy < 16; gy++) for (let gx = 0; gx < 6; gx++) {
    if (Math.random() < 0.42) {
      x.fillStyle = Math.random() < 0.25 ? '#ffd08a' : '#bcd6ff';
      x.globalAlpha = 0.35 + Math.random() * 0.6;
      x.fillRect(6 + gx * 9, 5 + gy * 7.5, 5, 4);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const bMats = [0x0d1220, 0x101828, 0x0b0f1a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
const city = new THREE.Group();
const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3030, fog: false });
const buildingTex = windowTexture(1);
for (let i = 0; i < 46; i++) {
  const a = (i / 46) * Math.PI * 2 + Math.random() * 0.06;
  const r = 300 + Math.random() * 60;
  const w = 22 + Math.random() * 26, d = 22 + Math.random() * 26, h = 26 + Math.random() * 90;
  const tex = buildingTex.clone(); tex.needsUpdate = true; tex.repeat.set(Math.round(w / 16), Math.round(h / 18));
  const m = new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, map: tex });
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(Math.sin(a) * r, h / 2, Math.cos(a) * r);
  b.rotation.y = a;
  city.add(b);
  if (h > 88) { const bc = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), beaconMat); bc.position.set(b.position.x, h + 1.6, b.position.z); city.add(bc); }
}
scene.add(city);

/* trees */
const treeGeo = new THREE.ConeGeometry(3.2, 10, 7);
const treeMat = new THREE.MeshStandardMaterial({ color: 0x0e2018, roughness: 1 });
const trunks = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 1 });
for (let i = 0; i < 40; i++) {
  const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 150;
  const x = Math.sin(a) * r, z = Math.cos(a) * r * 0.7;
  if (z < -80) continue;
  const t = new THREE.Mesh(treeGeo, treeMat); t.position.set(x, 6, z); city.add(t);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 4, 5), trunks); tr.position.set(x, 2, z); city.add(tr);
}

/* street lamps */
const lampMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
const lampGlow = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  const x = Math.sin(a) * 52, z = Math.cos(a) * 52;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 12, 6), lampMat);
  pole.position.set(x, 6, z); scene.add(pole);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), lampGlow);
  head.position.set(x, 12.4, z); scene.add(head);
  if ((!IS_MOBILE && i % 2 === 0) || (IS_MOBILE && i % 6 === 0)) { const pl = new THREE.PointLight(0xffc987, 26, 70, 2); pl.position.set(x, 12, z); scene.add(pl); }
}

/* ambient + moon */
scene.add(new THREE.HemisphereLight(0x3a4f8a, 0x141018, 1.6));
const moonLight = new THREE.DirectionalLight(0xa9c2ff, 1.35); moonLight.position.set(-120, 200, -180); scene.add(moonLight);
const moon = new THREE.Mesh(new THREE.SphereGeometry(11, 24, 16), new THREE.MeshBasicMaterial({ color: 0xcdd8ee, fog: false }));
moon.position.set(-360, 300, -780); scene.add(moon);

/* ---------- player ---------- */
const player = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2e4a7a, roughness: 0.7 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xe7c2a0, roughness: 0.8 });
const legMat = new THREE.MeshStandardMaterial({ color: 0x1a2233, roughness: 0.9 });
const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.9, 4, 10), bodyMat); torso.position.y = 1.55; player.add(torso);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), skinMat); head.position.y = 2.42; player.add(head);
const hair = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), new THREE.MeshStandardMaterial({ color: 0x15100f, roughness: 1 })); hair.scale.set(1, 0.62, 1); hair.position.y = 2.55; player.add(hair);
const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.95, 4, 8), bodyMat); armL.position.set(-0.72, 1.55, 0); player.add(armL);
const armR = armL.clone(); armR.position.x = 0.72; player.add(armR);
const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.9, 4, 8), legMat); legL.position.set(-0.28, 0.62, 0); player.add(legL);
const legR = legL.clone(); legR.position.x = 0.28; player.add(legR);
const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.13, 10, 20), new THREE.MeshStandardMaterial({ color: 0xd0452a, roughness: 0.85 }));
scarf.rotation.x = Math.PI / 2; scarf.position.y = 2.12; player.add(scarf);
const pack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.34), new THREE.MeshStandardMaterial({ color: 0x1d2a3d, roughness: 0.9 }));
pack.position.set(0, 1.62, -0.52); player.add(pack);
player.position.set(0, 0, 26);
scene.add(player);

/* ---------- car ---------- */
const car = new THREE.Group();
const carBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 4.4), new THREE.MeshStandardMaterial({ color: 0xc41b2c, roughness: 0.35, metalness: 0.45 }));
carBody.position.y = 0.9; car.add(carBody);
const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 2.2), new THREE.MeshStandardMaterial({ color: 0x121820, roughness: 0.2, metalness: 0.4 }));
cabin.position.set(0, 1.48, -0.1); car.add(cabin);
const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 16);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.9 });
for (const [x, z] of [[-1.1, 1.4], [1.1, 1.4], [-1.1, -1.4], [1.1, -1.4]]) {
  const w = new THREE.Mesh(wheelGeo, wheelMat); w.rotation.z = Math.PI / 2; w.position.set(x, 0.44, z); car.add(w);
}
const headMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
for (const x of [-0.7, 0.7]) {
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), headMat); h.position.set(x, 0.95, 2.2); car.add(h);
  const t = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 })); t.position.set(x, 0.95, -2.2); car.add(t);
}
car.position.set(16, 0, 18); car.rotation.y = -0.5;
scene.add(car);

/* ---------- fireworks ---------- */
const palette = [0xff4d6d, 0xffd166, 0xff9f1c, 0xb388ff, 0x4cc9f0, 0xfff1a8, 0xff6ec7];
const mobile = IS_MOBILE;
const MAXP = mobile ? 9000 : 22000;

const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAXP * 3);
const pCol = new Float32Array(MAXP * 3);
const pSize = new Float32Array(MAXP);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('pcolor', new THREE.BufferAttribute(pCol, 3));
pGeo.setAttribute('psize', new THREE.BufferAttribute(pSize, 1));
const pMat = new THREE.ShaderMaterial({
  uniforms: { uOpacity: { value: 1 } },
  vertexShader: `attribute vec3 pcolor; attribute float psize; varying vec3 vC; void main(){ vC = pcolor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = psize * (420.0 / max(20.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vC; uniform float uOpacity; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a = pow(1.0 - r, 2.2); gl_FragColor = vec4(vC * (0.6 + a * 0.9), a * uOpacity); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
});
const points = new THREE.Points(pGeo, pMat);
points.frustumCulled = false;
scene.add(points);

const parts = [];
let burstCooldown = 0;
function addParticle(x, y, z, vx, vy, vz, r, g, b, size, life, drag, grav, trail) {
  if (parts.length >= MAXP) return;
  parts.push({ x, y, z, vx, vy, vz, r, g, b, size, life, max: life, tw: Math.random() < 0.3, drag: drag || 0.985, grav: grav || 7.5, trail: !!trail });
}

let meteorTimer = 4;
function spawnMeteor() {
  const x = (Math.random() - 0.5) * 900, y = 300 + Math.random() * 200, z = -560 - Math.random() * 320;
  const d = new THREE.Vector3((Math.random() - 0.5) * 1.1, -0.5 - Math.random() * 0.35, (Math.random() - 0.5) * 0.3).normalize();
  const sp = 200 + Math.random() * 90;
  addParticle(x, y, z, d.x * sp, d.y * sp, d.z * sp, 0.95, 0.98, 1.0, 2.0, 1.3, 1.0, 0, true);
}

const rockets = [];
const rocketMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
const rGeo = new THREE.SphereGeometry(0.33, 8, 6);

function launchAt(x, z, color, shape) {
  const m = new THREE.Mesh(rGeo, rocketMat.clone()); m.material.color.setHex(color);
  m.position.set(x, 0.4, z); scene.add(m);
  rockets.push({ mesh: m, vy: 34 + Math.random() * 16, targetY: shape === 'heart' ? 46 : TUNING.burstY[0] + Math.random() * (TUNING.burstY[1] - TUNING.burstY[0]), color, t: 0, shape });
}

function burst(x, y, z, color, big, shape) {
  const c = new THREE.Color(color);
  const c2 = new THREE.Color(palette[(Math.random() * palette.length) | 0]);
  const type = shape || ['sphere', 'ring', 'willow', 'palm'][(Math.random() * 4) | 0];
  const n = type === 'heart' ? (mobile ? 260 : 460) : (big ? (mobile ? 200 : 340) : (mobile ? 110 : 190));
  let e1 = null, e2 = null;
  if (type === 'ring' || type === 'heart') {
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    e1 = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    e2 = new THREE.Vector3().crossVectors(e1, dir).normalize();
  }
  for (let i = 0; i < n; i++) {
    let vx, vy, vz, size = 1.1 + Math.random() * 1.6, life = 1.6 + Math.random() * 1.8, drag = 0.985, grav = 7.5, trail = false, br = 0.7;
    const mix = Math.random();
    const r = c.r * (1 - mix) + c2.r * mix, g = c.g * (1 - mix) + c2.g * mix, b = c.b * (1 - mix) + c2.b * mix;
    if (type === 'ring') {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.08;
      const sp = (big ? 21 : 15) * (0.94 + Math.random() * 0.12);
      const ca = Math.cos(a), sa = Math.sin(a);
      vx = (e1.x * ca + e2.x * sa) * sp; vy = (e1.y * ca + e2.y * sa) * sp; vz = (e1.z * ca + e2.z * sa) * sp;
      size = 1.3 + Math.random() * 1.4; life = 1.4 + Math.random() * 1.2;
    } else if (type === 'willow') {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      const sp = (big ? 17 : 13) * (0.5 + Math.random() * 0.55);
      vx = sq * Math.cos(th) * sp; vy = u * sp * 0.85 + 4; vz = sq * Math.sin(th) * sp;
      life = 2.6 + Math.random() * 1.8; drag = 0.962; grav = 9.2; trail = Math.random() < 0.55; size = 1.0 + Math.random() * 1.1; br = 0.95;
    } else if (type === 'palm') {
      const a = Math.random() * Math.PI * 2, el = 0.5 + Math.random() * 0.5;
      const sp = (big ? 24 : 17) * (0.6 + Math.random() * 0.45);
      const hz = Math.sqrt(Math.max(0, 1 - el * el));
      vx = Math.cos(a) * hz * sp; vy = el * sp + 2; vz = Math.sin(a) * hz * sp;
      life = 2.2 + Math.random() * 1.4; drag = 0.972; grav = 8.4; trail = Math.random() < 0.4;
    } else if (type === 'heart') {
      const t = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.05;
      const k = (big ? 1.0 : 0.72) * (Math.random() < 0.3 ? 0.6 : 1.0);
      const hx = 16 * Math.pow(Math.sin(t), 3) * k;
      const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k;
      const jx = (Math.random() - 0.5) * 1.9, jy = (Math.random() - 0.5) * 1.9, jz = (Math.random() - 0.5) * 1.9;
      vx = e1.x * hx + e2.x * hy + jx; vy = e1.y * hx + e2.y * hy + jy; vz = e1.z * hx + e2.z * hy + jz;
      life = 2.4 + Math.random() * 1.2; drag = 0.987; grav = 2.4; size = 1.3 + Math.random() * 1.2; br = 0.95;
    } else {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      let sp = (big ? 22 : 16) * (0.4 + Math.random() * 0.85);
      if (Math.random() < 0.12) sp *= 1.55;
      vx = sq * Math.cos(th) * sp; vy = u * sp; vz = sq * Math.sin(th) * sp;
    }
    addParticle(x, y, z, vx, vy, vz, r * br, g * br, b * br, size, life, drag, grav, trail);
  }
  // crackle sparks
  setTimeout(() => {
    const cnt = mobile ? 40 : 70;
    for (let i = 0; i < cnt; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, sq = Math.sqrt(1 - u * u), sp = 2 + Math.random() * 4;
      addParticle(x, y, z, sq * Math.cos(th) * sp, u * sp - 2, sq * Math.sin(th) * sp, 1, 0.92, 0.7, 0.8 + Math.random() * 0.9, 0.7 + Math.random() * 0.7, 0.95, 6);
    }
  }, 700);
  // flash
  const fl = new THREE.PointLight(color, big ? 80 : 40, 500, 2); fl.position.set(x, y, z); scene.add(fl);
  setTimeout(() => scene.remove(fl), 160);
  sfxBoom(0.5 + Math.random() * 0.4, x);
}

/* audio */
let actx = null, master = null, soundOn = false;
function initAudio() {
  if (actx) return;
  actx = new (window.AudioContext || window.webkitAudioContext)();
  master = actx.createGain(); master.gain.value = 0.35; master.connect(actx.destination);
}
function sfxBoom(power, x) {
  if (!soundOn || !actx) return;
  const now = actx.currentTime;
  const pan = actx.createStereoPanner(); pan.pan.value = Math.max(-0.9, Math.min(0.9, (x - camera.position.x) / 260)); pan.connect(master);
  // low thump
  const o = actx.createOscillator(); const g = actx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(90, now); o.frequency.exponentialRampToValueAtTime(32, now + 0.35);
  g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.7 * power, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
  o.connect(g); g.connect(pan); o.start(now); o.stop(now + 1.0);
  // noise burst
  const len = actx.sampleRate * 1.2, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
  const src = actx.createBufferSource(); src.buffer = buf;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 0.6;
  const g2 = actx.createGain(); g2.gain.value = 0.5 * power;
  src.connect(f); f.connect(g2); g2.connect(pan); src.start(now);
}
function sfxWhoosh(x) {
  if (!soundOn || !actx) return;
  const now = actx.currentTime;
  const len = actx.sampleRate * 0.55, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len) * 0.35;
  const src = actx.createBufferSource(); src.buffer = buf;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(300, now); f.frequency.exponentialRampToValueAtTime(2400, now + 0.5);
  const g = actx.createGain(); g.gain.value = 0.35;
  const pan = actx.createStereoPanner(); pan.pan.value = Math.max(-0.9, Math.min(0.9, (x - camera.position.x) / 260));
  src.connect(f); f.connect(g); g.connect(pan); pan.connect(master); src.start(now);
}

/* ---------- controls ---------- */
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyV') toggleView();
  if (e.code === 'KeyE') toggleCar();
  if (e.code === 'KeyF') finale();
  if (e.code === 'Space') jump();
});
addEventListener('keyup', e => { keys[e.code] = false; });

let yaw = 0, pitch = -0.04, dragging = false, lastX = 0, lastY = 0, moved = 0;
let view = 'third';
function baseFov(){ return innerWidth < innerHeight ? 68 : 58; }
let inCar = false;
let charge = 0, chargeTimer = 0;
const joy = { active:false, x:0, y:0, id:null };
const joyEl = document.getElementById('joy'), knob = document.getElementById('joyknob');
function setJoy(e){ const r = joyEl.getBoundingClientRect(); const cx = r.left + r.width/2, cy = r.top + r.height/2; const dx = e.clientX - cx, dy = e.clientY - cy; const R = r.width/2; const d = Math.hypot(dx,dy) || 1; const k = Math.min(1, d / R); joy.x = (dx/d)*k; joy.y = (dy/d)*k; knob.style.transform = 'translate(' + (dx/R*R*0.8) + 'px,' + (dy/R*R*0.8) + 'px)'; }
if (joyEl) { joyEl.addEventListener('pointerdown', e => { joy.active = true; joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); setJoy(e); e.stopPropagation(); }); joyEl.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) { setJoy(e); e.stopPropagation(); } }); const end = e => { if (e.pointerId === joy.id) { joy.active = false; joy.x=0; joy.y=0; joy.id=null; knob.style.transform=''; } }; joyEl.addEventListener('pointerup', end); joyEl.addEventListener('pointercancel', end); }
let jumpV = 0;

renderer.domElement.addEventListener('pointerdown', e => {
  dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
  initAudio();
  if (!soundOn) { /* wait for toggle */ }
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
  moved += Math.abs(dx) + Math.abs(dy);
  yaw -= dx * 0.0026; pitch = Math.max(-0.5, Math.min(0.35, pitch - dy * 0.0022));
});
renderer.domElement.addEventListener('pointerup', e => {
  dragging = false;
  if (moved < 6) launchFromClick(e.clientX, e.clientY);
});

function launchFromClick(cx, cy) {
  const ndc = new THREE.Vector2((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3(); rc.ray.intersectPlane(plane, hit);
  let x, z;
  if (hit && isFinite(hit.x)) { x = hit.x; z = hit.z; } else { x = camera.position.x; z = camera.position.z - 80; }
  const d = Math.hypot(x - camera.position.x, z - camera.position.z);
  if (d > 380) { const k = 380 / d; x = camera.position.x + (x - camera.position.x) * k; z = camera.position.z + (z - camera.position.z) * k; }
  const color = palette[(Math.random() * palette.length) | 0];
  launchAt(x, z, color); sfxWhoosh(x);
  charge++;
  if (charge >= TUNING.clickFinaleAt) { charge = 0; setTimeout(finale, 250); }
  clearTimeout(chargeTimer); chargeTimer = setTimeout(() => { charge = 0; }, 2500);
}

function toggleView() {
  view = view === 'third' ? 'first' : 'third';
  player.visible = !inCar && view !== 'first';
  if (view === 'first') { camera.fov = innerWidth < innerHeight ? 80 : 72; } else { camera.fov = baseFov(); }
  camera.updateProjectionMatrix();
}
function toggleCar() {
  const d = player.position.distanceTo(car.position);
  if (!inCar && d < 6) { inCar = true; player.visible = false; }
  else if (inCar) { inCar = false; player.visible = view !== 'first'; player.position.copy(car.position).add(new THREE.Vector3(2.2, 0, 0)); }
}
function jump() { if (!inCar && player.position.y <= 0.01) jumpV = 9; }

/* ---------- finale ---------- */
let finaleTimer = null;
function finale() {
  if (finaleTimer) return;
  let i = 0;
  finaleTimer = setInterval(() => {
    const total = Math.round(TUNING.finaleRockets * (mobile ? 0.55 : 1));
    if (i < total) {
      const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 160;
      const x = Math.sin(a) * r, z = Math.cos(a) * r - 40;
      launchAt(x, z, palette[i % palette.length]); sfxWhoosh(x);
      i++;
    } else {
      clearInterval(finaleTimer); finaleTimer = null;
      if (TUNING.finaleHeart) { launchAt(0, -28, 0xff3b5c, 'heart'); sfxWhoosh(0); }
      setTimeout(showCard, 4200);
    }
  }, 160);
}
function showCard() {
  document.getElementById('card-name').textContent = NAME;
  document.getElementById('card-line').textContent = LINE;
  document.getElementById('card').classList.add('show');
  setTimeout(() => document.getElementById('card').classList.remove('show'), 14000);
}

/* ---------- UI ---------- */
document.getElementById('btn-view').onclick = toggleView;
document.getElementById('btn-car').onclick = toggleCar;
document.getElementById('btn-finale').onclick = () => { initAudio(); finale(); };
document.getElementById('sound').onclick = () => {
  initAudio(); soundOn = !soundOn;
  document.getElementById('sound').textContent = soundOn ? '声音 开' : '声音 关';
};
document.getElementById('intro').onclick = () => {
  initAudio(); if (!soundOn) { soundOn = true; document.getElementById('sound').textContent = '声音 开'; }
  document.getElementById('intro').style.opacity = 0;
  setTimeout(() => document.getElementById('intro').classList.add('hidden'), 1200);
};

/* ---------- camera & movement ---------- */
const vel = new THREE.Vector3();
let carSpeed = 0, walkT = 0;
function update(dt) {
  rippleMat.uniforms.t.value += dt * 0.18;
  meteorTimer -= dt; if (meteorTimer <= 0) { spawnMeteor(); meteorTimer = TUNING.meteorEvery[0] + Math.random() * (TUNING.meteorEvery[1] - TUNING.meteorEvery[0]); }
  beaconMat.color.setRGB(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(performance.now() * 0.0022)), 0.05, 0.05);
  // movement input
  let mx = 0, mz = 0;
  if (keys['KeyW'] || keys['ArrowUp']) mz += 1;
  if (keys['KeyS'] || keys['ArrowDown']) mz -= 1;
  if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
  if (joy.active) { mx += joy.x; mz += -joy.y; }
  const len = Math.hypot(mx, mz) || 1;

  if (inCar) {
    const acc = (keys['KeyW'] || keys['ArrowUp']) ? 22 : ((keys['KeyS'] || keys['ArrowDown']) ? -18 : 0);
    carSpeed += acc * dt * 2.2; carSpeed *= Math.pow(0.35, dt);
    carSpeed = Math.max(-14, Math.min(26, carSpeed));
    const steer = ((keys['KeyA'] || keys['ArrowLeft']) ? 1 : 0) - ((keys['KeyD'] || keys['ArrowRight']) ? 1 : 0);
    car.rotation.y += steer * Math.min(1.6, Math.abs(carSpeed) * 0.06 + 0.2) * dt * Math.sign(carSpeed || 1) * 1.8;
    car.position.x += Math.sin(car.rotation.y) * carSpeed * dt;
    car.position.z += Math.cos(car.rotation.y) * carSpeed * dt;
    // bounds
    if (car.position.z < -70) car.position.z = -70;
    const rr = Math.hypot(car.position.x, car.position.z); if (rr > 340) { car.position.x *= 340 / rr; car.position.z *= 340 / rr; }
  } else {
    const speed = (keys['ShiftLeft'] || keys['ShiftRight']) ? TUNING.runSpeed : TUNING.playerSpeed;
    const dir = new THREE.Vector3(mx, 0, mz).normalize();
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3().addScaledVector(forward, mz / len).addScaledVector(right, mx / len);
    if (mz || mx) {
      player.position.addScaledVector(move, speed * dt);
      player.rotation.y = Math.atan2(move.x, move.z);
      walkT += dt * speed * 1.8;
      legL.rotation.x = Math.sin(walkT) * 0.7; legR.rotation.x = -Math.sin(walkT) * 0.7;
      armL.rotation.x = -Math.sin(walkT) * 0.55; armR.rotation.x = Math.sin(walkT) * 0.55;
    } else {
      legL.rotation.x *= 0.85; legR.rotation.x *= 0.85; armL.rotation.x *= 0.85; armR.rotation.x *= 0.85;
    }
    // jump
    if (jumpV !== 0 || player.position.y > 0) {
      jumpV -= 26 * dt; player.position.y += jumpV * dt;
      if (player.position.y <= 0) { player.position.y = 0; jumpV = 0; }
    }
    // lake block
    const lx = player.position.x, lz = player.position.z + 235;
    if (Math.hypot(lx, lz) < 152) player.position.z = Math.min(player.position.z, -235 + Math.sqrt(Math.max(0, 152*152 - lx*lx)));
    // world bounds
    const rr = Math.hypot(player.position.x, player.position.z);
    if (rr > 360) { player.position.x *= 360 / rr; player.position.z *= 360 / rr; }
  }

  // camera
  const target = inCar ? car.position : player.position;
  const headH = inCar ? 1.9 : 2.35;
  if (view === 'first') {
    const yawCar = inCar ? car.rotation.y : yaw;
    camera.position.set(target.x, target.y + headH, target.z);
    camera.position.x += Math.sin(yawCar) * (inCar ? -0.4 : 0);
    camera.position.z += Math.cos(yawCar) * (inCar ? -0.4 : 0);
    camera.lookAt(target.x - Math.sin(yawCar) * 20, target.y + headH + 2.2 + pitch * 14, target.z - Math.cos(yawCar) * 20);
  } else {
    const dist = inCar ? 11.5 : (innerWidth < innerHeight ? TUNING.camDist + 1.6 : TUNING.camDist);
    const cx = target.x + Math.sin(yaw) * dist * Math.cos(pitch * 0.6);
    const cz = target.z + Math.cos(yaw) * dist * Math.cos(pitch * 0.6);
    const cy = target.y + 3.2 + Math.sin(pitch * 2) * 4;
    camera.position.lerp(new THREE.Vector3(cx, cy, cz), 1 - Math.pow(0.001, dt));
    camera.lookAt(target.x, target.y + (inCar ? 4.6 : TUNING.camLift), target.z);
  }

  // rockets
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.mesh.position.y += r.vy * dt; r.vy -= 9 * dt; r.t += dt;
    // trail sparks
    if (Math.random() < 0.8) addParticle(r.mesh.position.x + (Math.random()-.5)*0.3, r.mesh.position.y, r.mesh.position.z + (Math.random()-.5)*0.3, (Math.random()-.5)*2, -3 - Math.random()*3, (Math.random()-.5)*2, 1, 0.75, 0.35, 1.6, 0.5);
    if (r.mesh.position.y >= r.targetY || r.vy <= 2) {
      burst(r.mesh.position.x, r.mesh.position.y, r.mesh.position.z, r.color, true, r.shape);
      scene.remove(r.mesh); rockets.splice(i, 1);
    }
  }

  // particles update
  let n = 0;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.vy -= p.grav * dt; const dg = Math.pow(p.drag, dt * 60); p.vx *= dg; p.vy *= dg; p.vz *= dg;
    if (p.trail && Math.random() < 0.5) addParticle(p.x, p.y, p.z, p.vx * 0.2, p.vy * 0.2, p.vz * 0.2, p.r * 0.55, p.g * 0.55, p.b * 0.55, p.size * 0.7, 0.35 + Math.random() * 0.25, 0.93, 4);
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
  for (let i = 0; i < parts.length && n < MAXP; i++, n++) {
    const p = parts[i];
    const k = Math.pow(p.life / p.max, 1.6);
    pPos[n*3] = p.x; pPos[n*3+1] = p.y; pPos[n*3+2] = p.z;
    pCol[n*3] = p.r * k; pCol[n*3+1] = p.g * k; pCol[n*3+2] = p.b * k;
    pSize[n] = p.size * (0.5 + 0.5 * k) * (p.tw ? (0.7 + 0.5 * Math.sin(performance.now() * 0.02 + i)) : 1);
  }
  pGeo.setDrawRange(0, n);
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.pcolor.needsUpdate = true;
  pGeo.attributes.psize.needsUpdate = true;
}

/* ---------- loop ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.72, 0.5, 0.22);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(0.05, clock.getDelta());
  update(dt);
  let err=''; try{ composer.render(); }catch(e){ err=e.message; }
  requestAnimationFrame(animate);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; if (!view || view==='third') camera.fov = baseFov(); camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

window.addEventListener('error', e => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:8px;top:40px;color:#f88;font-size:12px;z-index:99;max-width:90%';
  d.textContent = 'ERR: ' + e.message; document.body.appendChild(d);
});

// demo mode for headless screenshots
if (location.search.includes('demo')) {
  if (location.search.includes('lake')) { player.position.set(0, 0, -80); yaw = 0; pitch = 0.06; }
  if (location.search.includes('fp')) toggleView();
  if (location.search.includes('car')) { player.position.copy(car.position).add(new THREE.Vector3(-2.4, 0, 0.5)); toggleCar(); }
  const intro = document.getElementById('intro');
  if (intro) { intro.style.display = 'none'; }
  setTimeout(() => { for (let i = 0; i < 5; i++) setTimeout(() => launchAt((Math.random()-0.5)*160, (Math.random()-0.5)*120 - 20, palette[i%palette.length]), i * 500); }, 1200);
  if (location.search.includes('finale')) { setTimeout(finale, 1200); }
  if (location.search.includes('heart')) { setTimeout(() => burst(0, 46, -26, 0xff3b5c, true, 'heart'), 900); }
  if (location.search.includes('burst')) { setTimeout(()=>burst(0,45,-30,0xff4d6d,true), 800); setTimeout(()=>burst(35,55,-50,0xffd166,true), 1200); setTimeout(()=>burst(-30,40,-40,0x4cc9f0,true), 1600); } else { setInterval(() => { const a=Math.random()*Math.PI*2, rr=50+Math.random()*120; launchAt(Math.sin(a)*rr, Math.cos(a)*rr-30, palette[(Math.random()*palette.length)|0]); }, 700); }
}
