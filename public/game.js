// Balapan Lari Jalanan Kota Malam Live — game 3D prosedural (Three.js) untuk TikTok Live.
import * as THREE from 'three';
import { sfx, onAudioState, unlockAudio } from './sfx.js';

const socket = io();
const params = new URLSearchParams(location.search);
const TTS = params.get('tts') !== '0';
const DEMO = params.get('demo') === '1';
const VOICE_PREF = (params.get('voice') || '').toLowerCase();

let idVoice = null;
function loadIdVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  const idList = vs.filter((v) => v.lang.toLowerCase().startsWith('id') || /indonesia|ardi|gadis|andika|damayanti/i.test(v.name));
  idVoice = (VOICE_PREF && idList.find((v) => v.name.toLowerCase().includes(VOICE_PREF)))
    || idList.find((v) => /ardi/i.test(v.name))
    || idList.find((v) => /andika/i.test(v.name))
    || idList.find((v) => /google bahasa indonesia/i.test(v.name))
    || idList.find((v) => /gadis|damayanti/i.test(v.name))
    || idList[0]
    || null;
}
loadIdVoice();
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = loadIdVoice;

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

try { await Promise.race([document.fonts.load('800 48px "Baloo 2"'), new Promise((r) => setTimeout(r, 1400))]); } catch {}

// ============================== KONFIGURASI TIM ==============================
const DEFAULT_TEAMS = [
  { id: 'merah', num: 1, name: 'Mas Cilok', short: 'Merah', emoji: '🔴', color: '#ff3b5c', hex: 0xff3b5c, accentHex: 0xffd166, gear: 'headband' },
  { id: 'biru', num: 2, name: 'Bang Ojol', short: 'Biru', emoji: '🔵', color: '#2596ff', hex: 0x2596ff, accentHex: 0x06d6a0, gear: 'helmet' },
  { id: 'kuning', num: 3, name: 'Mbak Jamu', short: 'Kuning', emoji: '🟡', color: '#ffbe0b', hex: 0xffbe0b, accentHex: 0xff5400, gear: 'cap' },
  { id: 'hijau', num: 4, name: 'Bocil Turbo', short: 'Hijau', emoji: '🟢', color: '#06d6a0', hex: 0x06d6a0, accentHex: 0x8338ec, gear: 'backcap' },
];
let TEAMS = DEFAULT_TEAMS;
const TRACK_LEN = 100; // 0 -> -100 (100 meter)
const LANES = [-1.74, -0.58, 0.58, 1.74];

// ============================== RENDERER & SCENE ==============================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
$('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = gradientTexture(['#090418', '#1f1042', '#6a1b5b', '#e76f51']);
scene.fog = new THREE.Fog(0x1f1042, 22, 62);
const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 140);

function layout() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h);
  camera.aspect = a;
  camera.fov = a < 0.8 ? 58 : 42;
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
layout();

function gradientTexture(stops) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...o });
function mesh(geo, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function makeLabel(text, { size = 44, color = '#fff', bg = 'rgba(14,8,28,.78)', height = 0.34, stroke = null } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
  g.font = font; const pad = size * 0.42;
  const w = Math.ceil(g.measureText(text).width + pad * 2), h = Math.ceil(size * 1.32);
  c.width = w; c.height = h; g.font = font;
  if (bg) { g.fillStyle = bg; roundRect(g, 0, 0, w, h, h / 2); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (stroke) { g.lineWidth = size * 0.18; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2 + 2); }
  g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 2);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(c), transparent: true, depthWrite: false }));
  sp.scale.set((height * w) / h, height, 1); sp.renderOrder = 10;
  return sp;
}
function makeSignMesh(w, h, title, sub, bgColor, borderColor, textColor = '#fff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = bgColor; roundRect(g, 6, 6, 500, 180, 26); g.fill();
  g.lineWidth = 10; g.strokeStyle = borderColor; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 72px "Baloo 2", sans-serif'; g.fillStyle = textColor; g.fillText(title, 256, sub ? 78 : 96, 460);
  if (sub) { g.font = '700 38px "Baloo 2", sans-serif'; g.fillStyle = borderColor; g.fillText(sub, 256, 140, 460); }
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: canvasTex(c), side: THREE.DoubleSide })
  );
}

// ============================== LIGHTING ==============================
scene.add(new THREE.HemisphereLight(0x9b7dff, 0x241736, 1.15));
const moonLight = new THREE.DirectionalLight(0xdbe8ff, 1.1);
moonLight.position.set(-8, 16, 12);
scene.add(moonLight);
const packLight = new THREE.PointLight(0xffd27a, 24, 22, 1.4);
packLight.position.set(0, 5.5, 0);
packLight.castShadow = true;
packLight.shadow.mapSize.set(1024, 1024);
scene.add(packLight);

// ============================== KOTA MALAM & LINTASAN ==============================
// Lantai tanah & aspal utama (z: +12 s/d -118)
mesh(new THREE.PlaneGeometry(90, 150), mat(0x1b152b, { roughness: 0.95 }), 0, -0.02, -52).receiveShadow = true;
const road = mesh(new THREE.BoxGeometry(5.2, 0.08, 132), mat(0x2c2b3d, { roughness: 0.78 }), 0, 0, -52);
road.castShadow = false;
// Pembatas tepi jalan menyala neon
mesh(new THREE.BoxGeometry(0.14, 0.14, 132), mat(0x4cc9f0, { emissive: 0x1b6ca8, emissiveIntensity: 0.8 }), -2.65, 0.05, -52);
mesh(new THREE.BoxGeometry(0.14, 0.14, 132), mat(0xff006e, { emissive: 0x990042, emissiveIntensity: 0.8 }), 2.65, 0.05, -52);
// Trotoar kiri & kanan
mesh(new THREE.BoxGeometry(4.5, 0.22, 132), mat(0x4c445e), -4.95, 0.09, -52).castShadow = false;
mesh(new THREE.BoxGeometry(4.5, 0.22, 132), mat(0x4c445e), 4.95, 0.09, -52).castShadow = false;
// Garis pemisah 4 lajur
for (const lx of [-1.16, 0, 1.16]) {
  for (let z = 6; z >= -112; z -= 3.6) {
    mesh(new THREE.BoxGeometry(0.09, 0.02, 1.6), mat(0xf4e8c1, { emissive: 0x332b18 }), lx, 0.05, z).castShadow = false;
  }
}

// Garis Start (z = 0) & Garis Finish (z = -100)
function checkerStrip(z) {
  for (let i = 0; i < 13; i++) {
    const col = i % 2 ? 0xffffff : 0x111111;
    mesh(new THREE.BoxGeometry(0.4, 0.025, 0.45), mat(col), -2.4 + i * 0.4, 0.052, z).castShadow = false;
    mesh(new THREE.BoxGeometry(0.4, 0.025, 0.45), mat(i % 2 ? 0x111111 : 0xffffff), -2.4 + i * 0.4, 0.052, z - 0.45).castShadow = false;
  }
}
checkerStrip(0.2);
checkerStrip(-TRACK_LEN);

// Gapura START & Gapura FINISH
function buildArch(z, title, sub, bg, border) {
  const g = new THREE.Group(); g.position.set(0, 0, z); scene.add(g);
  const pillar = mat(0x2b1055, { metalness: 0.4 });
  for (const sx of [-2.8, 2.8]) {
    mesh(new THREE.CylinderGeometry(0.13, 0.16, 4.6, 12), pillar, sx, 2.3, 0, g);
    mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: z === 0 ? 0x4cc9f0 : 0xffd166 }), sx, 4.65, 0, g);
  }
  mesh(new THREE.BoxGeometry(5.9, 0.2, 0.32), mat(0x1b0b38), 0, 4.5, 0, g);
  const sign = makeSignMesh(3.8, 1.05, title, sub, bg, border, '#fff');
  sign.position.set(0, 4.45, 0.2); g.add(sign);
  return g;
}
buildArch(0.4, '🏁 START 🏁', 'LINTASAN KOTA MALAM 100M', '#180c36', '#4cc9f0');
const finishArch = buildArch(-TRACK_LEN, '🏆 FINISH 🏆', 'GARIS KEMENANGAN!', '#5e0b45', '#ffd166');
const finishTape = mesh(new THREE.BoxGeometry(5.2, 0.14, 0.06), new THREE.MeshBasicMaterial({ color: 0xff006e }), 0, 1.05, -TRACK_LEN);

// Penanda jarak setiap 25 meter di pinggir jalan
for (const m of [25, 50, 75]) {
  const post = new THREE.Group(); post.position.set(-3.65, 0, -m); scene.add(post);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 8), mat(0x8d99ae), 0, 1.05, 0, post);
  const s = makeSignMesh(1.15, 0.55, `${m}M`, '', '#140b29', '#ffd166', '#ffd166');
  s.position.set(0, 2.0, 0.06); post.add(s);
}

// Bintang & Bulan purnama kota malam
{
  const g = new THREE.BufferGeometry(); const p = [];
  for (let i = 0; i < 360; i++) p.push(rand(-55, 55), rand(14, 42), rand(-130, 10));
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
  moon.position.set(-14, 20, -110); scene.add(moon);
}

// Gedung kota malam dengan jendela bercahaya + ruko neon di pinggir trotoar
function windowTexture(cols, rows) {
  const c = document.createElement('canvas'); c.width = cols * 16; c.height = rows * 20;
  const g = c.getContext('2d'); g.fillStyle = '#140e29'; g.fillRect(0, 0, c.width, c.height);
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    if (Math.random() < 0.42) {
      g.fillStyle = pick(['#ffd27a', '#ffb703', '#fff1c1', '#4cc9f0', '#ff8fab']);
      g.fillRect(x * 16 + 4, y * 20 + 5, 8, 10);
    }
  }
  return canvasTex(c);
}
const NEON_SHOPS = [
  ['WARUNG 24H', '#ff006e'],
  ['KOPI MALAM', '#4cc9f0'],
  ['BAKSO URAT', '#ffd166'],
  ['BENGKEL', '#06d6a0'],
  ['MARTABAK', '#ff9f1c'],
  ['SATE MADURA', '#e63946'],
];
const cityBulbs = [];
for (let z = 4; z >= -112; z -= 10) {
  for (const side of [-1, 1]) {
    // Lampu jalan kota hangat
    const lx = side * 3.75;
    mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.1, 8), mat(0x4a4e69), lx, 2.05, z);
    mesh(new THREE.BoxGeometry(0.85, 0.08, 0.1), mat(0x4a4e69), lx - side * 0.38, 4.05, z);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe29a })
    );
    bulb.position.set(lx - side * 0.72, 3.92, z);
    scene.add(bulb);
    cityBulbs.push(bulb);

    // Gedung latar
    const bw = rand(3.5, 5.5), bh = rand(6, 15), bz = z + rand(-2, 2);
    const tex = windowTexture(Math.round(bw * 1.8), Math.round(bh * 1.3));
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, 5.5),
      new THREE.MeshStandardMaterial({ color: 0x1c1533, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.95 })
    );
    b.position.set(side * rand(8.6, 10.6), bh / 2, bz);
    scene.add(b);

    // Papan neon toko di beberapa blok
    if (Math.random() < 0.55) {
      const [label, col] = pick(NEON_SHOPS);
      const ns = makeSignMesh(1.9, 0.7, label, 'BUKA MALAM', '#120824', col, col);
      ns.position.set(side * 5.8, 2.5, bz);
      ns.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      scene.add(ns);
    }

    // Pohon kota bulat atau penonton chibi di trotoar
    if (Math.random() < 0.55) {
      const px = side * 4.85, pz = z - 4.5;
      mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.4, 8), mat(0x5c3d2e), px, 0.9, pz);
      mesh(new THREE.SphereGeometry(0.75, 10, 8), mat(0x2a6f4e), px, 2.0, pz);
    } else {
      const sx = side * 4.7, pz = z - 4.5;
      const spec = new THREE.Group(); spec.position.set(sx, 0.2, pz); spec.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(spec);
      mesh(new THREE.CapsuleGeometry(0.16, 0.3, 4, 8), mat(pick([0xff595e, 0x1982c4, 0xffca3a, 0x8ac926])), 0, 0.38, 0, spec);
      mesh(new THREE.SphereGeometry(0.18, 10, 8), mat(0xd89c6a), 0, 0.75, 0, spec);
    }
  }
}

// ============================== KARAKTER PELARI 3D ==============================
const runners = [];
class Runner {
  constructor(team, idx) {
    this.team = team;
    this.idx = idx;
    this.laneX = LANES[idx];
    this.z = 0;
    this.baseSpeed = 2.0;
    this.boostUntil = 0;
    this.boostPower = 1.0;
    this.slipUntil = 0;
    this.stumbleUntil = 0;
    this.shockUntil = 0;
    this.shieldUntil = 0;
    this.phase = idx * 1.4;
    this.finished = false;
    this.finishTime = 0;
    this.lastSupporter = '';
    this.wins = 0;

    this.group = new THREE.Group();
    this.group.position.set(this.laneX, 0, 0);
    scene.add(this.group);

    this.body = new THREE.Group();
    this.group.add(this.body);

    const skin = mat(0xd49b6a);
    const outfit = mat(team.hex, { roughness: 0.55 });
    const accent = mat(team.accentHex, { roughness: 0.45 });
    const shoeMat = mat(0xffffff);

    // Torso + nomor punggung
    mesh(new THREE.CapsuleGeometry(0.24, 0.34, 4, 12), outfit, 0, 0.76, 0, this.body);
    const badge = makeLabel(String(team.num), { size: 54, color: '#111', bg: '#fff', height: 0.28 });
    badge.position.set(0, 0.78, 0.28);
    this.body.add(badge);

    // Kepala chibi
    this.head = new THREE.Group(); this.head.position.set(0, 1.24, 0); this.body.add(this.head);
    mesh(new THREE.SphereGeometry(0.28, 18, 14), skin, 0, 0, 0, this.head);
    for (const ex of [-0.1, 0.1]) {
      mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(0xffffff), ex, 0.03, -0.24, this.head);
      mesh(new THREE.SphereGeometry(0.025, 6, 6), mat(0x111111), ex, 0.03, -0.27, this.head);
      mesh(new THREE.SphereGeometry(0.042, 8, 6), mat(0xff6b6b), ex * 1.6, -0.06, -0.22, this.head);
    }

    // Aksesoris unik tiap pelari (menghadap -Z saat berlari)
    if (team.gear === 'headband') {
      mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.08, 18), accent, 0, 0.13, 0, this.head);
      mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), accent, 0.08, 0.1, 0.28, this.head).rotation.z = -0.5;
    } else if (team.gear === 'helmet') {
      mesh(new THREE.SphereGeometry(0.31, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), outfit, 0, 0.04, 0, this.head);
      mesh(new THREE.BoxGeometry(0.38, 0.09, 0.06), mat(0x111111, { metalness: 0.4 }), 0, 0.05, -0.28, this.head);
    } else if (team.gear === 'cap') {
      mesh(new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), accent, 0, 0.05, 0, this.head);
      mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 14), accent, 0, 0.12, -0.18, this.head);
    } else {
      mesh(new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), accent, 0, 0.05, 0, this.head);
      mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14), accent, 0, 0.12, 0.2, this.head);
      mesh(new THREE.BoxGeometry(0.32, 0.34, 0.16), accent, 0, 0.78, 0.24, this.body); // tas kecil
    }

    // Lengan & Kaki artikulasi
    this.armL = new THREE.Group(); this.armL.position.set(-0.29, 0.94, 0); this.body.add(this.armL);
    mesh(new THREE.CapsuleGeometry(0.075, 0.26, 4, 8), outfit, 0, -0.18, 0, this.armL);
    mesh(new THREE.SphereGeometry(0.075, 8, 6), skin, 0, -0.36, 0, this.armL);

    this.armR = new THREE.Group(); this.armR.position.set(0.29, 0.94, 0); this.body.add(this.armR);
    mesh(new THREE.CapsuleGeometry(0.075, 0.26, 4, 8), outfit, 0, -0.18, 0, this.armR);
    mesh(new THREE.SphereGeometry(0.075, 8, 6), skin, 0, -0.36, 0, this.armR);

    this.legL = new THREE.Group(); this.legL.position.set(-0.12, 0.45, 0); this.body.add(this.legL);
    mesh(new THREE.CapsuleGeometry(0.08, 0.24, 4, 8), mat(0x1f2235), 0, -0.18, 0, this.legL);
    mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), shoeMat, 0, -0.38, -0.04, this.legL);

    this.legR = new THREE.Group(); this.legR.position.set(0.12, 0.45, 0); this.body.add(this.legR);
    mesh(new THREE.CapsuleGeometry(0.08, 0.24, 4, 8), mat(0x1f2235), 0, -0.18, 0, this.legR);
    mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), shoeMat, 0, -0.38, -0.04, this.legR);

    // Efek Roket Turbo di belakang
    this.rocketFx = new THREE.Group(); this.rocketFx.visible = false; this.body.add(this.rocketFx);
    for (const sx of [-0.14, 0.14]) {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.62, 8),
        new THREE.MeshBasicMaterial({ color: 0xff5400, transparent: true, opacity: 0.9 })
      );
      f.rotation.x = Math.PI / 2; f.position.set(sx, 0.22, 0.38);
      this.rocketFx.add(f);
      const c = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.38, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff04d })
      );
      c.rotation.x = Math.PI / 2; c.position.set(sx, 0.22, 0.32);
      this.rocketFx.add(c);
    }

    // Efek Perisai Sultan
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.26, wireframe: true })
    );
    this.shieldMesh.position.set(0, 0.78, 0);
    this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);

    // Efek Bintang Pusing (Kulit Pisang / Petir)
    this.dizzyGroup = new THREE.Group();
    this.dizzyGroup.position.set(0, 1.65, 0);
    this.dizzyGroup.visible = false;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
      st.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      this.dizzyGroup.add(st);
    }
    this.group.add(this.dizzyGroup);

    // Label nama di atas pelari
    this.label = makeLabel(`${team.num}${team.emoji} ${team.short}`, { size: 40, color: '#fff', bg: team.color + 'cc', height: 0.28 });
    this.label.position.set(0, 1.92, 0);
    this.group.add(this.label);
    this.subLabel = null;
    this.lastLabelState = '';
  }

  refreshLabel(statusTag = '') {
    const key = `${statusTag}|${this.lastSupporter}`;
    if (key === this.lastLabelState) return;
    this.lastLabelState = key;
    if (this.subLabel) {
      this.group.remove(this.subLabel);
      this.subLabel.material.map?.dispose();
      this.subLabel.material.dispose();
      this.subLabel = null;
    }
    const text = statusTag || (this.lastSupporter ? `+${this.lastSupporter.slice(0, 10)}` : '');
    if (text) {
      this.subLabel = makeLabel(text, { size: 32, color: '#ffd166', bg: 'rgba(10,6,22,.84)', height: 0.21 });
      this.subLabel.position.set(0, 2.22, 0);
      this.group.add(this.subLabel);
    }
  }
}

// ============================== PARTIKEL & PETIR ==============================
const particles = [];
function dotTex(col) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return canvasTex(c);
}
const TEX = { dust: dotTex('rgba(255,255,255,0.5)'), spark: dotTex('#ffbe0b'), water: dotTex('#4cc9f0') };

function spawnParticle(obj, vel, { life = 1.4, gravity = -5, spin = 3, isMesh = false } = {}) {
  scene.add(obj);
  particles.push({ obj, vel, life, max: life, gravity, spin, isMesh });
}
function floatText(text, pos, color = '#ffd166') {
  const l = makeLabel(text, { color, bg: null, stroke: '#120824', height: 0.28 });
  l.position.copy(pos);
  scene.add(l);
  particles.push({ obj: l, vel: new THREE.Vector3(0, 1.1, 0), life: 1.4, max: 1.4, gravity: 0, spin: 0, isMesh: false });
}
function spawnLightningBolt(targetRunner) {
  const x = targetRunner.group.position.x, z = targetRunner.z;
  const g = new THREE.Group();
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xfff04d });
  let curX = x, curY = 12;
  for (let i = 0; i < 6; i++) {
    const nextX = x + (i === 5 ? 0 : rand(-0.45, 0.45));
    const nextY = 12 - (i + 1) * 1.85;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.0, 6), boltMat);
    seg.position.set((curX + nextX) / 2, (curY + nextY) / 2, z);
    seg.rotation.z = Math.atan2(curX - nextX, curY - nextY);
    g.add(seg);
    curX = nextX; curY = nextY;
  }
  spawnParticle(g, new THREE.Vector3(0, 0, 0), { life: 0.45, gravity: 0, spin: 0, isMesh: false });
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: pick([0xfff04d, 0xffbe0b, 0xffffff]) }));
    sp.position.set(x, 1.0, z);
    spawnParticle(sp, new THREE.Vector3(rand(-3, 3), rand(2, 5.5), rand(-3, 3)), { life: 0.7, gravity: -9, isMesh: true });
  }
}
function fireworksAt(centerZ, bursts = 5) {
  for (let b = 0; b < bursts; b++) {
    setTimeout(() => {
      const cx = rand(-3.5, 3.5), cy = rand(4.5, 7.5), cz = centerZ + rand(-3, 3);
      const col = pick([0xff006e, 0xffbe0b, 0x06d6a0, 0x4cc9f0, 0xf72585]);
      for (let i = 0; i < 24; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color: col }));
        m.position.set(cx, cy, cz);
        const a = Math.random() * Math.PI * 2, el = rand(-1, 1), sp = rand(2.5, 5.5);
        spawnParticle(m, new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp + el * 2, rand(-2, 2)), { life: 1.5, gravity: -3.8, isMesh: true });
      }
    }, b * 320);
  }
}
function confettiAt(centerZ, n = 70) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.18),
      new THREE.MeshBasicMaterial({ color: pick([0xff006e, 0xffbe0b, 0x4cc9f0, 0x06d6a0, 0xffffff]), side: THREE.DoubleSide })
    );
    m.position.set(rand(-2.5, 2.5), 4.2, centerZ + rand(-1, 1));
    spawnParticle(m, new THREE.Vector3(rand(-3.5, 3.5), rand(2, 6), rand(-2, 2)), { life: 3.0, gravity: -4.5, isMesh: true });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.obj);
      p.obj.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); });
      particles.splice(i, 1);
      continue;
    }
    if (p.gravity) p.vel.y += p.gravity * dt;
    p.obj.position.addScaledVector(p.vel, dt);
    if (p.isMesh && p.spin) { p.obj.rotation.x += p.spin * dt; p.obj.rotation.y += p.spin * dt; }
    if (!p.isMesh && p.obj.material) p.obj.material.opacity = clamp(p.life / p.max, 0, 1);
  }
}

// ============================== RINTANGAN & KULIT PISANG ==============================
const obstacles = [];
function clearObstacles() {
  for (const ob of obstacles) {
    scene.remove(ob.mesh);
    ob.mesh.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  }
  obstacles.length = 0;
}

function makeObstacleMesh(type) {
  const g = new THREE.Group();
  if (type === 'cone') {
    mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), mat(0xff6b00), 0, 0.025, 0, g);
    mesh(new THREE.ConeGeometry(0.18, 0.48, 12), mat(0xff6b00), 0, 0.27, 0, g);
    mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 12), mat(0xffffff), 0, 0.29, 0, g);
  } else if (type === 'puddle') {
    mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.02, 14), mat(0x2596ff, { roughness: 0.15, metalness: 0.35 }), 0, 0.05, 0, g);
  } else if (type === 'drink') {
    mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.36, 12), mat(0x06d6a0, { emissive: 0x035f46 }), 0, 0.28, 0, g);
    mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 12), mat(0xffbe0b), 0, 0.34, 0, g);
  } else if (type === 'banana') {
    const yel = mat(0xffe135, { emissive: 0x554400 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const lobe = mesh(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8), yel, Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12, g);
      lobe.rotation.z = Math.PI / 2.2;
      lobe.rotation.y = a;
    }
    mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 6), mat(0x5b3a1e), 0, 0.13, 0, g);
  }
  return g;
}

function spawnObstacle(type, laneIdx, z, owner = '') {
  const m = makeObstacleMesh(type);
  m.position.set(LANES[laneIdx], 0.04, z);
  scene.add(m);
  obstacles.push({ type, laneIdx, z, mesh: m, used: false, owner, age: 0 });
}

function spawnRoadCourse() {
  clearObstacles();
  for (let z = -14; z >= -90; z -= 6.5) {
    const lane = Math.floor(Math.random() * 4);
    const r = Math.random();
    const type = r < 0.45 ? 'cone' : (r < 0.78 ? 'puddle' : 'drink');
    spawnObstacle(type, lane, z + rand(-1.2, 1.2));
  }
}

// ============================== STATE & SUPORTER ==============================
const STORE_KEY = 'balapan_live_v1';
function loadSaved() { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; } }
const saved = loadSaved();
const supporters = new Map(); // user -> { user, nickname, avatar, teamId, points }
let teamWins = { merah: 0, biru: 0, kuning: 0, hijau: 0, ...(saved.teamWins || {}) };
let round = Number(saved.round || 1);
let phase = 'countdown'; // countdown | racing | finished
let phaseTimer = 3.0;
let raceTime = 0;
let lastCountdownInt = 4;

function saveState() {
  try {
    const top = [...supporters.values()].sort((a, b) => b.points - a.points).slice(0, 40);
    localStorage.setItem(STORE_KEY, JSON.stringify({ teamWins, round, supporters: top }));
  } catch {}
}
if (Array.isArray(saved.supporters)) {
  for (const s of saved.supporters) if (s?.user) supporters.set(s.user, s);
}

// ============================== HUD HELPERS ==============================
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function chatMsg(html, cls = '') {
  const el = document.createElement('div');
  el.className = 'msg ' + cls; el.innerHTML = html;
  const box = $('chat'); box.appendChild(el);
  while (box.children.length > 7) box.firstChild.remove();
}
function toast(text, cls = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + cls; el.textContent = text;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3100);
}
let bannerTimer = null;
function showGiftBanner(title, name, giftDesc) {
  $('gb-title').textContent = title;
  $('gb-name').textContent = name;
  $('gb-gift').textContent = giftDesc;
  $('gift-banner').classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('gift-banner').classList.add('hidden'), 3200);
}

// Antrian suara komentator (TTS bahasa Indonesia)
let bubbleTimer = null;
const speechQueue = [];
let speaking = false;
function cleanForSpeech(s) {
  return String(s).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s+/g, ' ').trim();
}
function say(text, to = '', comment = '', priority = false) {
  $('bubble-to').innerHTML = to ? `🎙️ ke <span>${esc(to)}</span>${comment ? ` <small>"${esc(comment.slice(0, 26))}"</small>` : ''}` : '🎙️ Komentator Bang Joday';
  $('bubble-text').textContent = text;
  $('bubble').classList.remove('hidden');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => $('bubble').classList.add('hidden'), 4200);
  if (!TTS || !('speechSynthesis' in window)) return;
  const clean = cleanForSpeech(text);
  if (!clean) return;
  if (priority) {
    speechSynthesis.cancel();
    speechQueue.length = 0;
    speaking = false;
  } else if (speechQueue.length >= 2) {
    speechQueue.shift();
  }
  speechQueue.push(clean);
  drainSpeech();
}
function drainSpeech() {
  if (speaking || speechQueue.length === 0) return;
  const next = speechQueue.shift();
  const u = new SpeechSynthesisUtterance(next);
  if (idVoice) u.voice = idVoice;
  u.lang = idVoice?.lang || 'id-ID';
  u.rate = 1.06;
  u.pitch = 1.05;
  speaking = true;
  u.onend = u.onerror = () => { speaking = false; drainSpeech(); };
  speechSynthesis.speak(u);
}

// ============================== BUILD RUNNERS & BOARD ==============================
function buildTeamBoard() {
  const board = $('team-board');
  board.innerHTML = `<div id="team-head"><span>⚡ Ketik 1-4 / warna • Tap Like = Ngebut</span><span>🚀1💎 • 🍌10💎 • ⚡30💎</span></div>`
    + TEAMS.map((t) => `<div class="team-card" id="tc-${t.id}" style="--tc:${t.color}"><div class="num">${t.num} ${t.emoji}</div><div class="tname">${esc(t.name)}</div><div class="tkw">"${t.short}"</div></div>`).join('');

  $('rt-markers').innerHTML = TEAMS.map((t) => `<div class="rt-dot" id="dot-${t.id}" style="background:${t.color};left:0%">${t.num}</div>`).join('');
}

function initRunners() {
  runners.length = 0;
  TEAMS.forEach((t, i) => {
    const r = new Runner(t, i);
    r.wins = teamWins[t.id] || 0;
    runners.push(r);
  });
  buildTeamBoard();
}
initRunners();

function renderSupporters() {
  const list = [...supporters.values()].sort((a, b) => b.points - a.points).slice(0, 5);
  $('lb-list').innerHTML = list.length
    ? list.map((s) => {
      const t = TEAMS.find((x) => x.id === s.teamId);
      return `<li>${s.avatar ? `<img class="ava" src="${esc(s.avatar)}" alt="" />` : ''}<span class="n">${t ? t.emoji + ' ' : ''}${esc(s.nickname)}</span><span class="p">${s.points}</span></li>`;
    }).join('')
    : '<li><span class="n">Belum ada</span><span class="p">-</span></li>';
}

function renderStandings() {
  const sorted = [...runners].sort((a, b) => a.z - b.z); // paling negatif = paling depan
  $('stand-list').innerHTML = sorted.map((r, i) => {
    const pct = Math.min(100, Math.max(0, Math.round((-r.z / TRACK_LEN) * 100)));
    return `<li style="border-left-color:${r.team.color}"><span class="sn">#${i + 1} ${r.team.emoji} ${r.team.short}</span><span class="sw">${pct}m 🏆${teamWins[r.team.id] || 0}</span></li>`;
  }).join('');
  if (sorted[0]) $('rt-leader').textContent = `Memimpin: ${sorted[0].team.emoji} ${sorted[0].team.name}`;
  for (const r of runners) {
    const dot = $('dot-' + r.team.id);
    if (dot) dot.style.left = clamp((-r.z / TRACK_LEN) * 100, 0, 100) + '%';
  }
}

// ============================== LOGIKA INTERAKSI PENONTON ==============================
function getOrCreateSupporter(user, nickname = user, avatar = '') {
  const id = user || nickname || 'penonton';
  let s = supporters.get(id);
  if (!s) {
    s = { user: id, nickname: (nickname || id).slice(0, 20), avatar: avatar || '', teamId: '', points: 0 };
    supporters.set(id, s);
  } else {
    if (nickname) s.nickname = nickname.slice(0, 20);
    if (avatar) s.avatar = avatar;
  }
  return s;
}

function pickTeamForViewer(supporter, explicitTeamId = '') {
  if (explicitTeamId) {
    const r = runners.find((x) => x.team.id === explicitTeamId);
    if (r) { supporter.teamId = explicitTeamId; return r; }
  }
  if (supporter.teamId) {
    const r = runners.find((x) => x.team.id === supporter.teamId);
    if (r) return r;
  }
  // Jika penonton belum pernah pilih tim, dukung pelari acak agar seimbang
  const r = pick(runners);
  supporter.teamId = r.team.id;
  return r;
}

function boostRunner(runner, power, durSec, supporterName = '', label = '💨 GAS!') {
  if (phase === 'finished') return;
  const now = performance.now() / 1000;
  runner.boostPower = Math.max(runner.boostPower, power);
  runner.boostUntil = Math.max(runner.boostUntil, now + durSec);
  if (supporterName) runner.lastSupporter = supporterName;
  const tc = $('tc-' + runner.team.id);
  if (tc) { tc.classList.add('boosted'); setTimeout(() => tc.classList.remove('boosted'), 600); }
  floatText(label, runner.group.position.clone().add(new THREE.Vector3(0, 2.5, 0)), runner.team.color);
}

// ============================== SIKLUS RONDE BALAPAN ==============================
function startNewRace() {
  phase = 'countdown';
  phaseTimer = 3.2;
  raceTime = 0;
  lastCountdownInt = 4;
  finishTape.visible = true;
  $('winner-banner').classList.add('hidden');
  $('round').textContent = 'R' + round;
  $('timer').textContent = '0s';
  $('rt-status').textContent = `🏁 RONDE ${round} • SIAP-SIAP!`;
  for (const r of runners) {
    r.z = 0;
    r.baseSpeed = rand(2.05, 2.35);
    r.boostUntil = 0;
    r.boostPower = 1.0;
    r.slipUntil = 0;
    r.stumbleUntil = 0;
    r.shockUntil = 0;
    r.shieldUntil = 0;
    r.finished = false;
    r.lastSupporter = '';
    r.refreshLabel('');
    r.group.position.set(r.laneX, 0, 0);
    r.body.rotation.set(0, 0, 0);
    r.armL.rotation.set(0, 0, 0);
    r.armR.rotation.set(0, 0, 0);
    r.legL.rotation.set(0, 0, 0);
    r.legR.rotation.set(0, 0, 0);
    r.rocketFx.visible = false;
    r.shieldMesh.visible = false;
    r.dizzyGroup.visible = false;
  }
  spawnRoadCourse();
  renderStandings();
  saveState();
}

function finishRace(winner) {
  if (phase === 'finished') return;
  phase = 'finished';
  phaseTimer = 6.8;
  finishTape.visible = false;
  teamWins[winner.team.id] = (teamWins[winner.team.id] || 0) + 1;

  // Cari MVP Suporter dari tim pemenang
  const mvp = [...supporters.values()].filter((s) => s.teamId === winner.team.id).sort((a, b) => b.points - a.points)[0];
  $('wb-round').textContent = round;
  $('wb-team').textContent = `${winner.team.emoji} ${winner.team.name.toUpperCase()} JUARA!`;
  $('wb-sub').textContent = `Waktu tempuh ${raceTime.toFixed(1)} detik • Total Menang: ${teamWins[winner.team.id]}🏆`;
  $('wb-mvp').textContent = mvp ? `👑 MVP Suporter: ${mvp.nickname} (${mvp.points} poin)` : '👏 Terima kasih dukungan penonton!';
  $('winner-banner').classList.remove('hidden');
  $('rt-status').textContent = `🏆 ${winner.team.name} MENANG!`;

  sfx.win(true);
  fireworksAt(-TRACK_LEN, 6);
  confettiAt(-TRACK_LEN, 80);
  chatMsg(`🏆 <b>RONDE ${round} DIMENANGKAN ${winner.team.emoji} ${esc(winner.team.name)}</b>! (${raceTime.toFixed(1)}s)`, 'event');
  say(`Luar biasa! ${winner.team.name} melewati garis finish pertama! Selamat untuk tim ${winner.team.short}!`, '', '', true);

  round++;
  saveState();
  renderStandings();
  renderSupporters();
}

startNewRace();
renderSupporters();

// ============================== EVENT SOCKET.IO ==============================
let lastActivity = performance.now();

socket.on('init', ({ teams }) => {
  if (Array.isArray(teams) && teams.length === 4) {
    TEAMS = teams;
    buildTeamBoard();
  }
  renderStandings();
});

socket.on('status', (st) => {
  const c = $('conn'); c.classList.remove('hidden');
  c.textContent = st.state === 'connected' ? `🟢 Live: @${st.username}` : `⚪ ${st.message}`;
});
socket.on('viewers', ({ count }) => { $('viewers').textContent = Number(count || 0).toLocaleString('id-ID'); });

const localHandlers = new Map();
function onEv(ev, fn) {
  if (!localHandlers.has(ev)) localHandlers.set(ev, []);
  localHandlers.get(ev).push(fn);
  socket.on(ev, fn);
}
function fireLocal(ev, data) {
  (localHandlers.get(ev) || []).forEach((fn) => fn(data));
}

onEv('chat', (d) => {
  lastActivity = performance.now();
  chatMsg(`<b>${esc(d.nickname)}</b>: ${esc(d.comment)}`);
});

onEv('reply', (d) => {
  lastActivity = performance.now();
  const s = getOrCreateSupporter(d.user, d.nickname, d.avatar);
  if (d.team) {
    const r = pickTeamForViewer(s, d.team);
    s.points += 8;
    boostRunner(r, 1.55, 2.8, d.nickname, `🔥 +${d.nickname.slice(0, 10)}`);
  } else if (d.boost) {
    const r = pickTeamForViewer(s);
    s.points += 5;
    boostRunner(r, 1.4, 2.2, d.nickname, `💨 GAS!`);
  }
  chatMsg(`<b>🎙️ Bang Joday</b> ke <b>${esc(d.nickname)}</b>: ${esc(d.reply)}`, 'reply');
  say(d.reply, d.nickname, d.comment);
  renderSupporters();
});

onEv('like', (d) => {
  lastActivity = performance.now();
  const count = Math.max(1, Number(d.count || 1));
  const s = getOrCreateSupporter(d.user || d.uniqueId, d.nickname || d.uniqueId, d.avatar);
  const r = pickTeamForViewer(s);
  s.points += Math.min(20, count);
  boostRunner(r, 1.55, 2.4, s.nickname, `❤️ +${count}`);
  sfx.like();
  renderSupporters();
});

onEv('follow', (d) => {
  lastActivity = performance.now();
  const s = getOrCreateSupporter(d.user || d.uniqueId, d.nickname || d.uniqueId, d.avatar);
  const r = pickTeamForViewer(s);
  s.points += 15;
  boostRunner(r, 1.7, 3.0, s.nickname, `➕ FANS!`);
  toast(`➕ ${s.nickname} FOLLOW! ${r.team.emoji} ${r.team.name} Ngebut!`, 'follow');
  chatMsg(`➕ <b>${esc(s.nickname)}</b> follow & dorong ${r.team.emoji} <b>${r.team.name}</b>!`, 'event');
  sfx.follow();
  if (speechQueue.length < 2) say(`Makasih udah follow kak ${s.nickname}! ${r.team.name} langsung tambah ngebut!`);
  renderSupporters();
});

onEv('share', (d) => {
  lastActivity = performance.now();
  const now = performance.now() / 1000;
  const s = getOrCreateSupporter(d.user || d.uniqueId, d.nickname || d.uniqueId, d.avatar);
  const r = pickTeamForViewer(s);
  s.points += 30;
  r.shieldUntil = Math.max(r.shieldUntil, now + 5.0);
  boostRunner(r, 1.9, 4.0, s.nickname, `🔁 SHARE + KEBAL!`);
  toast(`🔁 ${s.nickname} BAGIKAN LIVE! ${r.team.emoji} ${r.team.name} +KEBAL!`, 'follow');
  chatMsg(`🔁 <b>${esc(s.nickname)}</b> bagikan live! ${r.team.emoji} ${r.team.name} kebal rintangan 5 detik!`, 'event');
  sfx.follow();
  say(`Terima kasih sudah bagikan live kak ${s.nickname}! ${r.team.name} langsung dapet perisai dan ngebut!`, '', '', true);
  renderSupporters();
});

onEv('gift', (d) => {
  lastActivity = performance.now();
  const now = performance.now() / 1000;
  const diamonds = Number(d.diamonds || 1);
  const name = d.nickname || d.uniqueId || 'Sultan';
  const s = getOrCreateSupporter(d.uniqueId || name, name, d.avatar);
  s.points += diamonds * 15;
  const itemType = d.itemType || (diamonds >= 30 ? 'lightning' : (diamonds >= 10 ? 'banana' : 'rocket'));

  const sorted = [...runners].sort((a, b) => a.z - b.z);
  const targetTeam = (d.teamId && runners.find((r) => r.team.id === d.teamId)) || pickTeamForViewer(s);

  if (itemType === 'rocket') {
    boostRunner(targetTeam, 2.05, 4.2, s.nickname, `🚀 ROKET TURBO!`);
    sfx.rocket();
    toast(`🚀 ${name} kirim ${d.giftName}! ${targetTeam.team.emoji} ${targetTeam.team.name} MELESAT!`);
    chatMsg(`🚀 <b>${esc(name)}</b> kasih Sepatu Roket ke ${targetTeam.team.emoji} <b>${targetTeam.team.name}</b>!`, 'event');
    say(`Wih ${name} nyalain Sepatu Roket buat ${targetTeam.team.name}! Melesat kencang!`);
  } else if (itemType === 'banana') {
    // Lempar kulit pisang ke depan pimpinan balapan (atau #2 kalau pendukung #1)
    const victim = sorted[0].team.id === targetTeam.team.id ? (sorted[1] || sorted[0]) : sorted[0];
    const dropZ = Math.max(-TRACK_LEN + 0.8, victim.z - 1.8);
    spawnObstacle('banana', victim.idx, dropZ, name);
    sfx.like();
    toast(`🍌 ${name} lempar KULIT PISANG ke ${victim.team.emoji} ${victim.team.name}!`, 'banana');
    chatMsg(`🍌 <b>${esc(name)}</b> lempar Kulit Pisang ke depan ${victim.team.emoji} <b>${victim.team.name}</b>!`, 'event');
    say(`Awas! ${name} ngelempar kulit pisang raksasa di depan ${victim.team.name}!`, '', '', true);
  } else {
    // Petir Sultan: sambar semua rival & beri perisai + super sprint ke jagoan pengirim!
    targetTeam.shieldUntil = Math.max(targetTeam.shieldUntil, now + 6.0);
    boostRunner(targetTeam, 2.45, 5.0, s.nickname, `👑 SUPER SPRINT!`);
    for (const r of runners) {
      if (r.team.id !== targetTeam.team.id) {
        r.shockUntil = Math.max(r.shockUntil, now + 2.8);
        spawnLightningBolt(r);
        floatText('⚡ SETRUM!', r.group.position.clone().add(new THREE.Vector3(0, 2.4, 0)), '#fff04d');
      }
    }
    sfx.thunder();
    sfx.win(false);
    showGiftBanner('⚡ SULTAN KIRIM PETIR KOTA! ⚡', name, `${d.giftName} (${diamonds}💎) • Rival tersambar petir!`);
    fireworksAt(targetTeam.z - 4, 4);
    chatMsg(`⚡ <b>SULTAN ${esc(name)}</b> menyambar semua rival dengan Petir & dorong ${targetTeam.team.emoji} <b>${targetTeam.team.name}</b>!`, 'event');
    say(`Gokil! Sultan ${name} turunin badai petir! Semua rival kesetrum sementara ${targetTeam.team.name} ngacir pakai perisai!`, '', '', true);
  }
  renderSupporters();
});

socket.on('obstacle:spawn', () => {
  const sorted = [...runners].sort((a, b) => a.z - b.z);
  const baseZ = Math.max(-TRACK_LEN + 3, (sorted[0]?.z || 0) - 7);
  for (let i = 0; i < 2; i++) {
    spawnObstacle(pick(['cone', 'puddle', 'banana']), Math.floor(Math.random() * 4), baseZ - rand(0, 5));
  }
  toast('🚧 Rintangan mendadak muncul di jalan!', 'banana');
});
socket.on('game:nextRace', () => startNewRace());
socket.on('game:reset', () => {
  supporters.clear();
  teamWins = { merah: 0, biru: 0, kuning: 0, hijau: 0 };
  round = 1;
  localStorage.removeItem(STORE_KEY);
  renderSupporters();
  startNewRace();
  toast('🔄 Skor & klasemen direset!');
});

// Status audio button
const soundBtn = $('sound-btn');
soundBtn.onclick = () => { unlockAudio(); if ('speechSynthesis' in window) speechSynthesis.resume(); };
onAudioState((st) => soundBtn.classList.toggle('hidden', st !== 'locked'));

// ============================== LOOP UTAMA & FISIKA LOMBA ==============================
let prev = performance.now();
let standingsTick = 0;
let idlePromoTimer = 0;

function updateRace(dt, now) {
  if (phase === 'countdown') {
    phaseTimer -= dt;
    const n = Math.ceil(phaseTimer);
    if (n !== lastCountdownInt && n >= 1 && n <= 3) {
      lastCountdownInt = n;
      $('countdown').textContent = n;
      $('countdown').classList.remove('hidden');
      sfx.countdown(false);
    }
    if (phaseTimer <= 0.35 && lastCountdownInt !== 0) {
      lastCountdownInt = 0;
      $('countdown').textContent = 'LARI! 🏃';
      sfx.countdown(true);
    }
    if (phaseTimer <= 0) {
      $('countdown').classList.add('hidden');
      phase = 'racing';
      $('rt-status').textContent = `🏁 RONDE ${round} • SEDANG BERLANGSUNG`;
    }
    // Animasi pemanasan pelari di garis start
    for (const r of runners) {
      r.phase += dt * 7;
      r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.08;
      r.armL.rotation.x = Math.sin(r.phase) * 0.4;
      r.armR.rotation.x = -Math.sin(r.phase) * 0.4;
    }
    return;
  }

  if (phase === 'finished') {
    phaseTimer -= dt;
    const leader = [...runners].sort((a, b) => a.z - b.z)[0];
    if (leader) {
      leader.phase += dt * 10;
      leader.body.rotation.y = Math.PI;
      leader.body.rotation.x = 0;
      leader.legL.rotation.x = 0;
      leader.legR.rotation.x = 0;
      leader.body.position.y = Math.abs(Math.sin(leader.phase)) * 0.38;
      leader.armL.rotation.z = -2.4 + Math.sin(leader.phase) * 0.25;
      leader.armR.rotation.z = 2.4 - Math.sin(leader.phase) * 0.25;
    }
    if (phaseTimer <= 0) startNewRace();
    return;
  }

  // Fase RACING
  raceTime += dt;
  $('timer').textContent = Math.floor(raceTime) + 's';

  for (const r of runners) {
    const isBoost = now < r.boostUntil;
    const isSlip = now < r.slipUntil;
    const isStumble = now < r.stumbleUntil;
    const isShock = now < r.shockUntil;
    const isShield = now < r.shieldUntil;

    let mul = 1.0;
    let statusTag = '';
    if (isShock) { mul = 0.22; statusTag = '⚡ KESETRUM!'; }
    else if (isSlip) { mul = 0.2; statusTag = '🍌 KEPLESET!'; }
    else if (isStumble) { mul = 0.45; statusTag = '🚧 KESANDUNG!'; }
    else if (isBoost) { mul = r.boostPower; statusTag = r.boostPower >= 2.0 ? '🚀 ROKET!' : '💨 NGEBUT!'; }
    if (isShield && !isShock) statusTag = statusTag ? '👑 ' + statusTag : '👑 KEBAL!';

    // Variasi pace organik tiap detik biar balapan dinamis
    const wave = 1 + Math.sin(now * 1.3 + r.idx * 2.1) * 0.12;
    const speed = r.baseSpeed * wave * mul;
    r.z -= speed * dt;
    r.group.position.z = r.z;

    // Visual FX
    r.rocketFx.visible = isBoost && r.boostPower >= 1.9 && !isSlip && !isShock;
    r.shieldMesh.visible = isShield;
    if (isShield) r.shieldMesh.rotation.y += dt * 2.4;
    r.dizzyGroup.visible = isSlip || isShock || isStumble;
    if (r.dizzyGroup.visible) r.dizzyGroup.rotation.y += dt * 6;
    r.refreshLabel(statusTag);

    // Animasi anggota badan pelari
    if (isSlip) {
      r.body.rotation.y += dt * 11;
      r.body.rotation.x = -0.35;
      r.body.position.y = Math.abs(Math.sin(now * 12)) * 0.22;
    } else if (isShock) {
      r.body.rotation.y = Math.sin(now * 40) * 0.25;
      r.body.rotation.x = 0;
      r.body.position.y = Math.abs(Math.sin(now * 28)) * 0.25;
    } else {
      r.body.rotation.y = 0;
      r.phase += dt * (4.5 + speed * 2.2);
      const sw = Math.sin(r.phase);
      r.legL.rotation.x = sw * 0.85;
      r.legR.rotation.x = -sw * 0.85;
      r.armL.rotation.x = -sw * 0.75;
      r.armR.rotation.x = sw * 0.75;
      r.body.position.y = Math.abs(sw) * 0.14;
      r.body.rotation.x = isBoost ? -0.22 : -0.1;

      if (Math.random() < (isBoost ? 0.45 : 0.12)) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: isBoost ? TEX.spark : TEX.dust, transparent: true, depthWrite: false }));
        sp.position.set(r.laneX + rand(-0.15, 0.15), 0.15, r.z + 0.35);
        sp.scale.setScalar(isBoost ? 0.34 : 0.22);
        spawnParticle(sp, new THREE.Vector3(rand(-0.2, 0.2), rand(0.3, 0.9), 0.6), { life: 0.45, gravity: 0, isMesh: false });
      }
    }

    // Cek tabrakan rintangan & item di jalurnya
    for (const ob of obstacles) {
      if (ob.used || ob.laneIdx !== r.idx) continue;
      if (Math.abs(ob.z - r.z) < 0.55) {
        ob.used = true;
        ob.mesh.visible = false;
        if (ob.type === 'drink') {
          boostRunner(r, 1.65, 2.5, r.lastSupporter, '🥤 STAMINA!');
          sfx.follow();
        } else if (isShield && ob.type !== 'banana') {
          floatText('🛡️ KEBAL!', r.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)), '#4cc9f0');
        } else if (ob.type === 'banana') {
          r.slipUntil = now + 2.5;
          sfx.banana();
          floatText('🍌 KEPLESET!', r.group.position.clone().add(new THREE.Vector3(0, 2.3, 0)), '#ffe135');
        } else if (ob.type === 'cone') {
          r.stumbleUntil = now + 1.25;
          sfx.stumble();
          floatText('🚧 KESANDUNG!', r.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), '#ff9f1c');
        } else if (ob.type === 'puddle') {
          r.stumbleUntil = now + 1.05;
          sfx.stumble();
          for (let k = 0; k < 6; k++) {
            const ws = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.water, transparent: true, depthWrite: false }));
            ws.position.set(r.laneX, 0.2, r.z); ws.scale.setScalar(0.28);
            spawnParticle(ws, new THREE.Vector3(rand(-1.5, 1.5), rand(1.5, 3), rand(-1, 1)), { life: 0.5, gravity: -6, isMesh: false });
          }
          floatText('💧 KECIPRATAN!', r.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), '#4cc9f0');
        }
      }
    }

    // Cek garis finish
    if (r.z <= -TRACK_LEN && !r.finished) {
      r.finished = true;
      finishRace(r);
      break;
    }
  }
}

function updateCamera(dt, now) {
  const sorted = [...runners].sort((a, b) => a.z - b.z);
  const leadZ = sorted[0]?.z ?? 0;
  const avgZ = runners.reduce((s, r) => s + r.z, 0) / Math.max(1, runners.length);
  const focusZ = leadZ * 0.65 + avgZ * 0.35;
  packLight.position.set(0, 5.5, focusZ - 2);

  const portrait = innerWidth / innerHeight < 0.8;
  let tx = 0, ty = portrait ? 5.1 : 3.6, tz = focusZ + (portrait ? 9.4 : 6.8);
  let lx = 0, ly = 1.0, lz = focusZ - 4.8;

  if (phase === 'countdown') {
    tx = Math.sin(now * 0.6) * 2.0;
    ty = portrait ? 3.8 : 2.9;
    tz = portrait ? 8.6 : 6.8;
    lx = 0; ly = 1.1; lz = -3.8;
  } else if (phase === 'finished') {
    const winX = sorted[0]?.laneX || 0;
    tx = winX * 0.4 + Math.sin(now * 1.1) * 1.8;
    ty = 3.1;
    tz = -TRACK_LEN + 6.2;
    lx = winX * 0.5; ly = 1.1; lz = -TRACK_LEN - 0.5;
  }
  camera.position.lerp(new THREE.Vector3(tx, ty, tz), clamp(dt * 4.2, 0, 1));
  camera.lookAt(lx, ly, lz);
}

function animate(t) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (t - prev) / 1000); prev = t;
  const now = t / 1000;

  // Kedip lampu neon & jalan kota
  cityBulbs.forEach((b, i) => b.material.color.setHex((Math.floor(now * 2 + i) % 9 === 0) ? 0xffd166 : 0xffe29a));
  for (const ob of obstacles) {
    if (!ob.used && ob.type === 'drink') ob.mesh.rotation.y += dt * 3;
  }

  updateRace(dt, now);
  updateCamera(dt, now);
  updateParticles(dt);

  standingsTick += dt;
  if (standingsTick > 0.16) {
    standingsTick = 0;
    renderStandings();
  }

  // Promo otomatis jika chat sepi > 18 detik
  idlePromoTimer += dt;
  if (!DEMO && performance.now() - lastActivity > 18000 && idlePromoTimer > 22) {
    idlePromoTimer = 0;
    say('Ayo dukung jagoanmu! Ketik 1 Merah, 2 Biru, 3 Kuning, atau 4 Hijau! Tap layarnya biar tambah ngebut!');
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

// ============================== MODE DEMO (?demo=1) ==============================
if (DEMO) {
  const demoUsers = ['budi_santoso', 'sitinur', 'agus.ganteng', 'mbak_rina', 'dedek_gemoy', 'joko99', 'putri.ayu', 'rizky_ff'];
  const demoChats = [
    ['dukung 1 merah!', 'merah'], ['bang ojol gas 2!', 'biru'], ['mbak jamu 3 semangat!', 'kuning'],
    ['bocil turbo 4 meluncur!', 'hijau'], ['salip terusss!', ''], ['merah ayo juara!', 'merah'],
  ];
  let step = 0;
  setInterval(() => {
    const u = demoUsers[step % demoUsers.length];
    if (step % 5 === 1) {
      const n = Math.random();
      const item = n < 0.45 ? { giftName: 'Rose', diamonds: 1, itemType: 'rocket' }
        : (n < 0.8 ? { giftName: 'Kulit Pisang', diamonds: 10, itemType: 'banana' }
          : { giftName: 'Donut Sultan', diamonds: 30, itemType: 'lightning' });
      fireLocal('gift', { uniqueId: u, nickname: u, count: 1, ...item });
    } else if (step % 3 === 2) {
      fireLocal('like', { uniqueId: u, nickname: u, count: 15 });
    } else {
      const [comment, tm] = demoChats[step % demoChats.length];
      fireLocal('chat', { user: u, nickname: u, comment });
      fireLocal('reply', {
        user: u, nickname: u, comment, team: tm || null, boost: true,
        reply: tm ? `Mantap ${u}! Tim ${tm} langsung tancap gas! 🔥` : `Gaskan ${u}! 💨`,
      });
    }
    step++;
  }, 1900);
}
