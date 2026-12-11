import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { projects, profile, about } from './content.js';

// Le bureau / labo futuriste : une vraie pièce, des zones claires avec de grands panneaux,
// des chemins lumineux au sol, une mini-carte, des collisions, flèches + clic pour se déplacer.
const W = 20, D = 14, H = 5.2; // demi-largeur, demi-profondeur, hauteur
export const ZONES = [
  { id: 'mind', name: 'Compétences', sub: 'salle des serveurs · mon cerveau', pos: [0, -10.2], color: '#5ce1ff' },
  { id: 'pc', name: 'Ordinateur', sub: 'projets, documents, terminal', pos: [-17.2, 0.75], color: '#ffc46b' },
  { id: 'about', name: 'Parcours', sub: 'qui je suis', pos: [15.2, 0], color: '#b79bff' },
  { id: 'contact', name: 'Contact', sub: 'travaillons ensemble', pos: [12, 11.6], color: '#34d399' },
];
const SCREEN_Z = [-6.5, -1.75, 3, 7.75];
const BASE = './office/';

export class World {
  constructor(onZone) {
    this.onZone = onZone;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05070b');
    this.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 120);
    this.camOffset = new THREE.Vector3(0, 3.3, 6.2); this.baseOffset = this.camOffset.clone(); this.camYaw = 0; this.camYawTarget = 0;
    // angle libre choisi à la souris (ajouté à l'angle automatique)
    this.userYaw = 0; this.userPitch = 0; this.zoomK = 1; this.baseDist = this.camOffset.length(); this.baseElev = Math.atan2(this.camOffset.y, this.camOffset.z);
    this.camLook = new THREE.Vector3();
    this.clock = 0; this.enabled = false; this.target = null; this.pendingZone = null;
    this.colliders = []; this.pads = []; this.animated = [];
    this.keys = new Set(); this.insideZone = null;
    this.bindKeys();
  }

  // caméra orbitale autour de l'avatar
  orbitDrag(dx, dy) {
    this.userYaw -= dx * 0.006;
    this.userPitch = THREE.MathUtils.clamp(this.userPitch + dy * 0.004, 0.14 - this.baseElev, 1.25 - this.baseElev);
  }
  zoomBy(d) { this.zoomK = THREE.MathUtils.clamp(this.zoomK * Math.exp(d * 0.0012), 0.4, 1.7); }
  resetView() { this.userYaw = 0; this.userPitch = 0; this.zoomK = 1; }

  bindKeys() {
    const map = { ArrowUp: 'f', KeyW: 'f', KeyZ: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', KeyQ: 'l', ArrowRight: 'r', KeyD: 'r' };
    addEventListener('keydown', (e) => {
      if (e.code.startsWith('Shift')) this.keys.add('run');
      if (e.code === 'KeyC' && this.enabled && !e.target.closest?.('input, textarea')) this.resetView();
      const k = map[e.code]; if (!k || !this.enabled || !document.querySelector('#classic').hidden) return;
      e.preventDefault(); this.keys.add(k); this.target = null; this.pendingZone = null;
    });
    addEventListener('keyup', (e) => { const k = map[e.code]; if (k) this.keys.delete(k); if (e.code.startsWith('Shift')) this.keys.delete('run'); });
    addEventListener('blur', () => this.keys.clear());
  }

  async load(renderer, onProgress) {
    RectAreaLightUniformsLib.init();
    const pm = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    this.scene.fog = new THREE.FogExp2('#0b0f16', 0.012);
    const tl = new THREE.TextureLoader();
    const tex = (n, srgb, rep) => { const t = tl.load(BASE + 'tex/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.buildRoom(tex); this.buildLights(); this.buildServerRoom(); this.buildProjectsWall(); this.buildLounge(); this.buildContact(); this.buildPaths(); this.buildDecor();
    // modèles Poly Haven (CC0)
    const loader = new GLTFLoader(); const names = ['metal_office_desk', 'modern_arm_chair_01', 'sofa_03', 'modern_coffee_table_01', 'potted_plant_02', 'potted_plant_04', 'desk_lamp_arm_01', 'classic_laptop', 'steel_frame_shelves_02', 'modern_ceiling_lamp_01'];
    const total = names.length + 1; let done = 0; const tick = () => onProgress?.(++done / total);
    const models = Object.fromEntries(await Promise.all(names.map((n) => loader.loadAsync(`${BASE}models/${n}.gltf`).then((g) => { tick(); return [n, g.scene]; }))));
    this.placeFurniture(models);
    // personnage
    const g = await new GLTFLoader().loadAsync(this.characterUrl || './assets/yassine.glb'); tick();
    this.setupAvatar(g);
  }

  // ---------- pièce ----------
  buildRoom(tex) {
    const floorMat = new THREE.MeshPhysicalMaterial({ map: tex('concrete_floor_02_diff.jpg', true, [10, 7]), normalMap: tex('concrete_floor_02_nor.jpg', false, [10, 7]), roughnessMap: tex('concrete_floor_02_rough.jpg', false, [10, 7]), color: '#7c828b', roughness: 0.92, metalness: 0, clearcoat: 0, envMapIntensity: 0.35, normalScale: new THREE.Vector2(0.8, 0.8) });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.name = 'floor';
    this.floor = floor; this.scene.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ map: tex('concrete_panels_diff.jpg', true, [6, 1.5]), normalMap: tex('concrete_panels_nor.jpg', false, [6, 1.5]), roughnessMap: tex('concrete_panels_rough.jpg', false, [6, 1.5]), color: '#6c7480', roughness: 0.85 });
    const wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallMat); m.position.set(x, H / 2, z); m.rotation.y = ry; m.receiveShadow = true; this.scene.add(m); };
    wall(W * 2, 0, -D, 0); wall(W * 2, 0, D, Math.PI); wall(D * 2, -W, 0, Math.PI / 2); wall(D * 2, W, 0, -Math.PI / 2);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshStandardMaterial({ color: '#101318', roughness: 0.9 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; this.scene.add(ceil);
    // plinthes lumineuses
    const strip = (len, x, z, ry, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.03), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); m.position.set(x, 0.08, z); m.rotation.y = ry; this.scene.add(m); };
    strip(W * 2, 0, -D + 0.02, 0, '#1d63b8'); strip(W * 2, 0, D - 0.02, 0, '#1d63b8'); strip(D * 2, -W + 0.02, 0, Math.PI / 2, '#1d63b8'); strip(D * 2, W - 0.02, 0, Math.PI / 2, '#1d63b8');
    // murs = collisions
    this.box(-W - 1, -D - 1, W + 1, -D + 0.3); this.box(-W - 1, D - 0.3, W + 1, D + 1); this.box(-W - 1, -D, -W + 0.3, D); this.box(W - 0.3, -D, W + 1, D);
    // grand panneau d'accueil au-dessus de l'entrée (mur sud, vu en se retournant) et au-dessus de la salle serveurs
    this.sign(`${profile.name.toUpperCase()}`, `${profile.title} · ${profile.looking}`, '#5ce1ff', 9, 1.5, [-3, 3.9, D - 0.05], Math.PI);
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight('#b4c6dc', '#2a241e', 0.75));
    const rows = [-9, -3, 3, 9];
    for (const z of rows) for (const x of [-12, 0, 12]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 0.22), new THREE.MeshBasicMaterial({ color: '#8f9db0' }));
      bar.position.set(x, H - 0.05, z); this.scene.add(bar);
    }
    for (const [x, z] of [[-10, -3], [10, -3], [-10, 6], [10, 6], [0, 2]]) {
      const l = new THREE.RectAreaLight('#e6ecf5', 1.25, 10, 1.2); l.position.set(x, H - 0.1, z); l.lookAt(x, 0, z); this.scene.add(l);
    }
    const key = new THREE.DirectionalLight('#cfe0ff', 0.9); key.position.set(-4, 14, 6); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 40 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
    this.scene.add(key); this.scene.add(key.target);
  }

  // ---------- salle des serveurs (Compétences) ----------
  buildServerRoom() {
    const z0 = -7.2, x0 = 8;
    const glass = new THREE.MeshPhysicalMaterial({ color: '#9fd6ff', transmission: 0, transparent: true, opacity: 0.1, roughness: 0.6, metalness: 0, envMapIntensity: 0.25, side: THREE.DoubleSide });
    const frame = new THREE.MeshStandardMaterial({ color: '#1b2029', metalness: 0.5, roughness: 0.65 });
    const pane = (w, x, z, ry) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, H - 0.2, 0.04), glass); p.position.set(x, (H - 0.2) / 2, z); p.rotation.y = ry; this.scene.add(p); };
    pane(x0 - 1.6, -(x0 + 1.6) / 2, z0, 0); pane(x0 - 1.6, (x0 + 1.6) / 2, z0, 0);
    pane(D - 7.2, -x0, (-D + z0) / 2, Math.PI / 2); pane(D - 7.2, x0, (-D + z0) / 2, Math.PI / 2);
    for (const x of [-x0, -1.6, 1.6, x0]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, 0.12), frame); m.position.set(x, H / 2, z0); this.scene.add(m); }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 0.14), frame); lintel.position.set(0, 3.1, z0); this.scene.add(lintel);
    this.box(-x0, z0 - 0.1, -1.6, z0 + 0.1); this.box(1.6, z0 - 0.1, x0, z0 + 0.1); this.box(-x0 - 0.1, -D, -x0 + 0.1, z0); this.box(x0 - 0.1, -D, x0 + 0.1, z0);
    this.sign('COMPÉTENCES', 'Salle des serveurs · entre pour plonger dans mon cerveau', '#5ce1ff', 7.5, 1.25, [0, 4.15, z0 + 0.08], 0);
    // baies serveurs avec LED qui clignotent
    const rackMat = new THREE.MeshStandardMaterial({ color: '#0d1016', metalness: 0.4, roughness: 0.7 });
    const ledCanvas = document.createElement('canvas'); ledCanvas.width = 64; ledCanvas.height = 256; const c = ledCanvas.getContext('2d');
    c.fillStyle = '#05070a'; c.fillRect(0, 0, 64, 256);
    for (let y = 6; y < 256; y += 9) { c.fillStyle = '#161b24'; c.fillRect(4, y, 56, 6); for (let x = 8; x < 58; x += 7) { c.fillStyle = Math.random() < 0.5 ? '#2fd0ff' : Math.random() < 0.5 ? '#38ff9c' : '#0a2a3a'; c.fillRect(x, y + 2, 3, 2); } }
    const ledTex = new THREE.CanvasTexture(ledCanvas); ledTex.colorSpace = THREE.SRGBColorSpace;
    const ledMat = new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false }); this.ledMat = ledMat; this.ledTex = ledTex;
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = side * (2.8 + i * 1.25), z = -12.2;
      const r = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.4, 1.1), rackMat); r.position.set(x, 1.2, z); r.castShadow = true; this.scene.add(r);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 2.2), ledMat); f.position.set(x, 1.2, z + 0.56); this.scene.add(f);
      this.box(x - 0.55, z - 0.6, x + 0.55, z + 0.6);
    }
    // socle + cerveau holographique
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.9, 32), new THREE.MeshStandardMaterial({ color: '#12161d', metalness: 0.4, roughness: 0.65 }));
    ped.position.set(0, 0.45, -11.2); this.scene.add(ped); this.box(-1, -12.2, 1, -10.2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.03, 8, 64), new THREE.MeshBasicMaterial({ color: '#5ce1ff', toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.92, -11.2); this.scene.add(ring);
    const brain = new THREE.Group(); brain.position.set(0, 1.9, -11.2);
    const bw = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 3), new THREE.MeshBasicMaterial({ color: '#5ce1ff', wireframe: true, transparent: true, opacity: 0.55, toneMapped: false }));
    bw.scale.set(1, 0.8, 1.25); brain.add(bw);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), new THREE.MeshBasicMaterial({ color: '#2c7fff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); core.scale.set(1, 0.8, 1.25); brain.add(core);
    this.scene.add(brain); this.animated.push((t) => { brain.rotation.y = t * 0.5; brain.position.y = 1.9 + Math.sin(t * 1.3) * 0.06; });
    const spot = new THREE.PointLight('#4fc3ff', 6, 7, 2); spot.position.set(0, 2.2, -10.6); this.scene.add(spot);
    this.pad('mind', 0, -9.6, '#5ce1ff', 1.3);
  }

  // ---------- poste informatique : l'écran ouvre un vrai bureau (src/desktop.js) ----------
  buildProjectsWall() {
    this.sign('MON ORDINATEUR', 'Projets · documents · terminal · approche-toi de l’écran', '#ffc46b', 7, 1.15, [-W + 0.06, 4.25, 0.75], Math.PI / 2);
    const z = 0.75, dark = new THREE.MeshStandardMaterial({ color: '#15181f', metalness: 0.55, roughness: 0.35 });
    const wood = new THREE.MeshStandardMaterial({ color: '#2a2f38', metalness: 0.3, roughness: 0.5 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 3.4), wood); top.position.set(-W + 0.75, 0.76, z); top.castShadow = top.receiveShadow = true; this.scene.add(top);
    for (const dz of [-1.6, 1.6]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.74, 0.06), dark); leg.position.set(-W + 0.75, 0.37, z + dz); leg.castShadow = true; this.scene.add(leg); }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 3.4), new THREE.MeshBasicMaterial({ color: '#ffc46b', toneMapped: false })); strip.position.set(-W + 1.33, 0.75, z); this.scene.add(strip);
    // grand écran sur pied
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.12), dark); stand.position.set(-W + 0.42, 1.03, z); this.scene.add(stand);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.5), dark); foot.position.set(-W + 0.42, 0.79, z); this.scene.add(foot);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.32, 2.3), new THREE.MeshStandardMaterial({ color: '#07080b', metalness: 0.3, roughness: 0.6 }));
    bezel.position.set(-W + 0.4, 1.58, z); bezel.castShadow = true; this.scene.add(bezel);
    const tex = new THREE.CanvasTexture(this.desktopCanvas()); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; this.screenTex = tex;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.24), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set(-W + 0.435, 1.58, z); scr.rotation.y = Math.PI / 2; scr.userData.zone = 'pc'; this.scene.add(scr);
    this.pickScreens = [scr]; this.screen = scr;
    const glow = new THREE.RectAreaLight('#cfe2ff', 2.2, 2.2, 1.24); glow.position.set(-W + 0.5, 1.58, z); glow.lookAt(0, 1.58, z); this.scene.add(glow);
    // clavier + souris
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.62), dark); kb.position.set(-W + 1.0, 0.795, z); this.scene.add(kb);
    const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.58), new THREE.MeshBasicMaterial({ color: '#ffc46b', transparent: true, opacity: 0.25, toneMapped: false })); keys.rotation.x = -Math.PI / 2; keys.position.set(-W + 1.0, 0.807, z); this.scene.add(keys);
    const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.065), dark); mouse.position.set(-W + 1.0, 0.795, z + 0.55); this.scene.add(mouse);
    this.box(-W, z - 1.75, -W + 1.4, z + 1.75);
    this.screens = [{ point: new THREE.Vector3(-W + 0.435, 1.58, z), normal: new THREE.Vector3(1, 0, 0), dist: 1.05 }];
    scr.userData.screen = this.screens[0]; this.screenPoint = this.screens[0].point; this.activeScreen = this.screens[0];
    this.pad('pc', -17.3, z, '#ffc46b', 1.0); this.pads[this.pads.length - 1].screen = this.screens[0];
  }

  // les laptops des bureaux affichent aussi mes projets et ouvrent l'ordinateur
  laptopScreen(lap, x) {
    const lid = lap.getObjectByName('classic_laptop_screen'); if (!lid) return;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.31), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false }));
    plane.position.set(0.002, 0.245, 0.0372); lid.add(plane);
    lap.updateMatrixWorld(true);
    const point = plane.getWorldPosition(new THREE.Vector3()), normal = new THREE.Vector3(0, 0, 1).transformDirection(plane.matrixWorld);
    const screen = { point, normal, dist: 0.62 }; plane.userData.zone = 'pc'; plane.userData.screen = screen;
    this.screens.push(screen); this.pickScreens.push(plane);
    const glow = new THREE.PointLight('#cfe2ff', 0.6, 1.6, 2); glow.position.copy(point).addScaledVector(normal, 0.2); this.scene.add(glow);
    this.pad('pc', x + 0.95, 10.75, '#ffc46b', 0.45); this.pads[this.pads.length - 1].screen = screen;
  }

  // aperçu du bureau affiché sur l'écran 3D (même look que l'interface HTML)
  desktopCanvas() {
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 1280, 720); g.addColorStop(0, '#0d2340'); g.addColorStop(0.55, '#0a1426'); g.addColorStop(1, '#2a1a0c'); c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
    const r = c.createRadialGradient(900, 260, 10, 900, 260, 520); r.addColorStop(0, 'rgba(92,225,255,.35)'); r.addColorStop(1, 'rgba(92,225,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 1280, 720);
    const icons = [['Projets', '#ffc46b'], ['Compétences', '#5ce1ff'], ['Documents', '#ffc46b'], ['Terminal', '#9fe870'], ['Calculatrice', '#b79bff'], ['Contact', '#34d399'], ['Corbeille', '#9aa7b8']];
    c.font = '500 20px "Space Grotesk Variable", sans-serif'; c.textAlign = 'center';
    icons.forEach(([n, col], i) => { const x = 80, y = 60 + i * 88; c.fillStyle = col; round(c, x - 26, y, 52, 42, 8); c.fill(); c.fillStyle = '#e9f2ff'; c.fillText(n, x, y + 66); });
    // fenêtre explorateur
    c.fillStyle = 'rgba(16,22,34,.96)'; round(c, 260, 90, 820, 470, 14); c.fill(); c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(260, 90, 820, 44);
    c.textAlign = 'left'; c.fillStyle = '#e9f2ff'; c.font = '600 20px "Space Grotesk Variable", sans-serif'; c.fillText('Mes projets', 284, 120);
    projects.forEach((p, i) => { const x = 300 + (i % 2) * 390, y = 170 + Math.floor(i / 2) * 180; c.fillStyle = '#ffc46b'; round(c, x, y, 90, 70, 10); c.fill(); c.fillStyle = '#fff'; c.font = '700 26px "Space Grotesk Variable", sans-serif'; c.fillText(p.name, x + 110, y + 32); c.fillStyle = '#9fb3c8'; c.font = '400 18px "Space Grotesk Variable", sans-serif'; c.fillText(`${p.kind} · ${p.year}`, x + 110, y + 60); });
    c.fillStyle = 'rgba(8,12,20,.92)'; c.fillRect(0, 672, 1280, 48); c.fillStyle = '#ffc46b'; round(c, 610, 682, 60, 28, 8); c.fill();
    c.fillStyle = '#0a0f18'; c.font = '700 20px "Space Grotesk Variable", sans-serif'; c.textAlign = 'center'; c.fillText('Y', 640, 703);
    c.fillStyle = '#e9f2ff'; c.font = '500 18px "JetBrains Mono Variable", monospace'; c.fillText('Approche-toi pour utiliser l’ordinateur', 640, 620);
    return cv;
  }

  projectCanvas(p) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 1024, 576); g.addColorStop(0, '#0b1626'); g.addColorStop(1, '#05080f'); c.fillStyle = g; c.fillRect(0, 0, 1024, 576);
    c.fillStyle = '#ffc46b'; c.fillRect(0, 0, 10, 576);
    c.font = '500 26px "JetBrains Mono Variable", monospace'; c.fillStyle = '#ffc46b'; c.fillText(`${p.kind.toUpperCase()} · ${p.year}`, 60, 80);
    c.font = '700 76px "Space Grotesk Variable", sans-serif'; c.fillStyle = '#ffffff'; c.fillText(p.name, 60, 175);
    c.font = '400 32px "Space Grotesk Variable", sans-serif'; c.fillStyle = '#b8c9dc'; wrap(c, p.subtitle, 60, 235, 900, 42);
    let x = 60, y = 360; c.font = '500 24px "JetBrains Mono Variable", monospace';
    for (const t of Object.values(p.stack).flat().slice(0, 9)) { const w = c.measureText(t).width + 32; if (x + w > 980) { x = 60; y += 56; } c.strokeStyle = 'rgba(120,200,255,.45)'; c.lineWidth = 2; round(c, x, y - 30, w, 42, 21); c.stroke(); c.fillStyle = '#dceeff'; c.fillText(t, x + 16, y); x += w + 12; }
    c.font = '500 22px "JetBrains Mono Variable", monospace'; c.fillStyle = '#5ce1ff'; c.fillText('▶ APPROCHE-TOI POUR OUVRIR', 60, 535);
    return cv;
  }

  // ---------- salon parcours ----------
  buildLounge() {
    this.sign('PARCOURS', 'Qui je suis · mes valeurs', '#b79bff', 6, 1.1, [W - 0.06, 4.25, 0], -Math.PI / 2);
    about.timeline.forEach(([y, t, d], i) => {
      const cv = document.createElement('canvas'); cv.width = 640; cv.height = 400; const c = cv.getContext('2d');
      c.fillStyle = '#0c0f1a'; c.fillRect(0, 0, 640, 400); c.fillStyle = '#b79bff'; c.fillRect(0, 0, 640, 8);
      c.font = '500 26px "JetBrains Mono Variable", monospace'; c.fillStyle = '#b79bff'; c.fillText(y, 40, 70);
      c.font = '700 40px "Space Grotesk Variable", sans-serif'; c.fillStyle = '#fff'; wrap(c, t, 40, 130, 560, 46);
      c.font = '400 24px "Space Grotesk Variable", sans-serif'; c.fillStyle = '#b9c4d6'; wrap(c, d, 40, 230, 560, 32);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.62), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }));
      m.position.set(W - 0.07, 2.3, -4.2 + i * 4.2); m.rotation.y = -Math.PI / 2; this.scene.add(m);
    });
    this.pad('about', 15.2, 0, '#b79bff', 1.2);
  }

  // ---------- porte contact ----------
  buildContact() {
    const x = 12, z = D - 0.05;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2), new THREE.MeshStandardMaterial({ color: '#0a0d12', metalness: 0.3, roughness: 0.65, emissive: '#0a3a2a', emissiveIntensity: 0.6 }));
    door.position.set(x, 1.6, z); door.rotation.y = Math.PI; this.scene.add(door);
    const fm = new THREE.MeshBasicMaterial({ color: '#34d399', toneMapped: false });
    for (const [w, h, dx, dy] of [[2.36, 0.07, 0, 3.24], [0.07, 3.24, -1.15, 1.62], [0.07, 3.24, 1.15, 1.62]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), fm); b.position.set(x + dx, dy, z - 0.03); this.scene.add(b); }
    this.sign('CONTACT', 'Travaillons ensemble', '#34d399', 4.6, 1.0, [x, 4.0, z - 0.04], Math.PI);
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const c = cv.getContext('2d');
    c.fillStyle = '#06120e'; c.fillRect(0, 0, 640, 360);
    c.font = '700 40px "Space Grotesk Variable", sans-serif'; c.fillStyle = '#fff'; c.fillText(profile.name, 36, 72);
    c.font = '500 24px "JetBrains Mono Variable", monospace'; c.fillStyle = '#34d399';
    [profile.email, profile.linkedin.replace('https://www.', ''), profile.github.replace('https://', '')].forEach((t, i) => c.fillText(t, 36, 150 + i * 60));
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.24), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); s.position.set(x - 2.9, 1.8, z - 0.03); s.rotation.y = Math.PI; this.scene.add(s);
    this.pad('contact', x, 11.6, '#34d399', 1.1);
  }

  // ---------- chemins lumineux au sol depuis l'entrée ----------
  buildPaths() {
    const start = new THREE.Vector2(0, 9);
    const spawn = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.85, 64), new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 0.6 }));
    spawn.rotation.x = -Math.PI / 2; spawn.position.set(start.x, 0.012, start.y); this.scene.add(spawn); this.spawnRing = spawn;
    const pathMat = (c) => new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(c) }, uT: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uC; uniform float uT; varying vec2 vUv; void main(){ float side = smoothstep(0.5,0.35,abs(vUv.y-0.5)); float dash = smoothstep(0.35,0.5,fract(vUv.x*LEN - uT*0.8)) * (1.0 - smoothstep(0.5,0.65,fract(vUv.x*LEN - uT*0.8))); float a = side * (0.14 + dash*0.6); gl_FragColor = vec4(uC*(0.45+dash*0.75), a); }',
    });
    for (const z of ZONES) {
      const end = new THREE.Vector2(z.pos[0], z.pos[1]); const pts = z.id === 'mind' ? [start, new THREE.Vector2(0, -6.6), end] : [start, new THREE.Vector2(end.x * 0.55, start.y * 0.4 + end.y * 0.6), end];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1]; const len = a.distanceTo(b) - (i === pts.length - 2 ? 1.4 : 0);
        const m = pathMat(z.color); m.fragmentShader = m.fragmentShader.replaceAll('LEN', (len / 1.2).toFixed(1));
        const s = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.22), m); const dir = b.clone().sub(a).normalize();
        s.position.set(a.x + dir.x * len / 2, 0.011 + i * 0.001, a.y + dir.y * len / 2); s.rotation.x = -Math.PI / 2; s.rotation.z = -Math.atan2(dir.y, dir.x);
        this.scene.add(s); this.animated.push((t) => (m.uniforms.uT.value = t));
      }
      // nom de zone écrit au sol au départ du chemin
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const c = cv.getContext('2d');
      c.font = '600 54px "Space Grotesk Variable", sans-serif'; c.fillStyle = z.color; c.textAlign = 'center'; c.fillText(z.name.toUpperCase(), 256, 66);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.45), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 }));
      const dir = (pts[1].clone().sub(start)).normalize(); lab.position.set(start.x + dir.x * 2.6, 0.013, start.y + dir.y * 2.6); lab.rotation.x = -Math.PI / 2;
      this.scene.add(lab);
    }
  }

  buildDecor() {}

  placeFurniture(m) {
    const put = (name, x, z, ry = 0, s = 1, col = null) => {
      const o = m[name].clone(true); o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(s);
      o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      this.scene.add(o);
      if (col) { const b = new THREE.Box3().setFromObject(o); this.box(b.min.x - 0.15, b.min.z - 0.15, b.max.x + 0.15, b.max.z + 0.15); }
      return o;
    };
    // espace de travail (sud-ouest) : 3 postes
    for (const [i, x] of [-13, -9, -5].entries()) {
      put('metal_office_desk', x, 9.6, 0, 1, true);
      const lap = put('classic_laptop', x + 0.1, 9.55, 0.15); lap.position.y = 0.76;
      this.laptopScreen(lap, x);
      if (i !== 1) { const l = put('desk_lamp_arm_01', x - 0.55, 9.85, 0.6); l.position.y = 0.76; }
      put('modern_arm_chair_01', x, 10.7, Math.PI, 0.9);
    }
    // salon parcours (est)
    put('sofa_03', 17.6, 0, -Math.PI / 2, 1, true);
    put('modern_coffee_table_01', 15.9, 0, 0, 1, true);
    put('modern_arm_chair_01', 14.6, -2.8, Math.PI * 0.75, 1, true);
    put('modern_arm_chair_01', 14.6, 2.8, Math.PI * 0.25, 1, true);
    for (const [x, z] of [[18.6, -4.6], [18.6, 4.6], [-18.8, 12.6], [18.8, -12.6], [9, -6.4], [-9, -6.4]]) put(Math.abs(x) > 18 ? 'potted_plant_02' : 'potted_plant_04', x, z, 0, 1.1, true);
    for (const x of [6, 8.2]) put('steel_frame_shelves_02', x, 13.4, Math.PI, 1, true);
    for (const z of [-3, 3]) { const l = put('modern_ceiling_lamp_01', 15.9, z * 0.5, 0); l.position.y = H - 0.02; }
  }

  // ---------- aides ----------
  box(x1, z1, x2, z2) { this.colliders.push([x1, z1, x2, z2]); }
  blocked(x, z, r = 0.32) { return this.colliders.some(([a, b, c, d]) => x + r > a && x - r < c && z + r > b && z - r < d); }

  pad(id, x, z, color, r) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, toneMapped: false, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.014, z); m.userData.zone = id; this.scene.add(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.06, r, 48), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.015, z); this.scene.add(ring);
    this.animated.push((t) => { ring.material.opacity = 0.55 + 0.45 * Math.sin(t * 2.4 + x); });
    this.pads.push({ id, x, z, r: r + 0.35, mesh: m });
  }

  sign(title, sub, color, w, h, pos, ry) {
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = Math.round(1600 * h / w); const c = cv.getContext('2d');
    c.fillStyle = 'rgba(4,8,14,0.92)'; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = color; c.fillRect(0, cv.height - 10, cv.width, 10);
    c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.shadowColor = color; c.shadowBlur = 30;
    c.font = `700 ${Math.round(cv.height * 0.42)}px "Space Grotesk Variable", sans-serif`; c.fillText(title, cv.width / 2, cv.height * 0.55);
    c.shadowBlur = 0; c.fillStyle = color; c.font = `500 ${Math.round(cv.height * 0.13)}px "JetBrains Mono Variable", monospace`; c.fillText(sub, cv.width / 2, cv.height * 0.82);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }));
    m.position.set(...pos); m.rotation.y = ry; this.scene.add(m); return m;
  }

  setupAvatar(gltf) {
    const avatar = gltf.scene;
    avatar.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material = o.material.clone(); o.material.transparent = true; } } });
    this.avatar = avatar; this.scene.add(avatar); avatar.position.set(0, 0, 9);
    this.head = avatar.getObjectByName('mixamorigHead') || avatar.getObjectByName('Head');
    this.mixer = new THREE.AnimationMixer(avatar);
    const clip = (n) => gltf.animations.find((a) => a.name.toLowerCase().includes(n));
    this.actions = { idle: this.mixer.clipAction(clip('idle')), walk: this.mixer.clipAction(clip('walk')), run: this.mixer.clipAction(clip('run')) };
    Object.values(this.actions).forEach((a) => { a.play(); a.setEffectiveWeight(0); });
    this.actions.idle.setEffectiveWeight(1); this.current = 'idle';
    // pas plus rapides, accordés à la nouvelle vitesse de déplacement
    this.actions.walk.timeScale = 1.35; this.actions.run.timeScale = 1.2;
    // ombre de contact douce sous l'avatar (fonctionne même sans occlusion ambiante)
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sx = sc.getContext('2d');
    const gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.018; this.blob.renderOrder = 1; this.scene.add(this.blob);
    // colonne de téléportation
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, H, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#7fe6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.beam.position.set(0, H / 2, 9); this.scene.add(this.beam);
  }

  materialize(dur = 1.6) { this.matT = 0; this.matDur = dur; }

  // ---------- interactions ----------
  click(ndc) {
    if (!this.enabled || !this.avatar) return;
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const hs = this.pickScreens && ray.intersectObjects(this.pickScreens, false)[0];
    if (hs) {
      const sc = hs.object.userData.screen; this.activeScreen = sc;
      const pad = this.pads.find((q) => q.screen === sc);
      if (pad && Math.hypot(pad.x - this.avatar.position.x, pad.z - this.avatar.position.z) < 3.2) { this.insideZone = 'pc'; return this.onZone('pc'); }
      this.pendingZone = 'pc'; return this.moveTo(pad.x, pad.z);
    }
    const hp = ray.intersectObjects(this.pads.map((p) => p.mesh), false)[0];
    if (hp) return this.goToZone(hp.object.userData.zone);
    const hf = ray.intersectObject(this.floor, false)[0];
    if (hf) { this.pendingZone = null; this.moveTo(hf.point.x, hf.point.z); }
  }
  goToZone(id) {
    if (!this.enabled) return;
    const p = this.pads.find((q) => q.id === id) || this.pads.find((q) => q.id === 'pc');
    if (p.screen) this.activeScreen = p.screen;
    this.pendingZone = id; this.moveTo(p.x, p.z);
  }
  moveTo(x, z) { this.target = new THREE.Vector3(THREE.MathUtils.clamp(x, -W + 0.5, W - 0.5), 0, THREE.MathUtils.clamp(z, -D + 0.5, D - 0.5)); this.stuck = 0; }

  fade(name) {
    if (this.current === name) return;
    const from = this.actions[this.current], to = this.actions[name];
    to.reset().setEffectiveWeight(1).play(); to.crossFadeFrom(from, 0.25, true); this.current = name;
  }

  step(dir, speed, dt) {
    const p = this.avatar.position; const nx = p.x + dir.x * speed * dt, nz = p.z + dir.z * speed * dt;
    let moved = true;
    if (!this.blocked(nx, nz)) { p.x = nx; p.z = nz; } else if (!this.blocked(nx, p.z)) p.x = nx; else if (!this.blocked(p.x, nz)) p.z = nz; else moved = false;
    let dy = Math.atan2(dir.x, dir.z) - this.avatar.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.avatar.rotation.y += dy * Math.min(1, dt * 10);
    return moved;
  }

  checkPads() {
    const p = this.avatar.position;
    const pad = this.pads.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r);
    if (pad && this.insideZone !== pad.id) { this.insideZone = pad.id; if (pad.screen) this.activeScreen = pad.screen; this.keys.clear(); this.target = null; this.fade('idle'); this.onZone(pad.id); }
    if (!pad) this.insideZone = null;
  }

  update(dt) {
    this.clock += dt; const t = this.clock;
    this.animated.forEach((f) => f(t));
    if (this.ledTex && Math.floor(t * 4) !== this.ledTick) { this.ledTick = Math.floor(t * 4); this.ledTex.offset.y = (this.ledTick % 7) * 0.013; }
    if (!this.avatar) return;
    if (this.matT !== undefined && this.matT < this.matDur) {
      this.matT += dt; const k = Math.min(1, this.matT / this.matDur);
      this.beam.material.opacity = Math.sin(k * Math.PI) * 0.4; this.beam.scale.set(1 - k * 0.5, 1, 1 - k * 0.5);
      this.avatar.traverse((o) => { if (o.isMesh) o.material.opacity = Math.min(1, k * 1.6); });
      if (k >= 1) this.avatar.traverse((o) => { if (o.isMesh) { const m = o.material; m.opacity = 1; const cut = /eyelash|short02|hair|brow/i.test(o.name + m.name); m.transparent = false; m.alphaTest = cut ? 0.5 : 0; m.depthWrite = true; m.needsUpdate = true; } });
    }
    this.spawnRing.material.opacity = 0.4 + 0.3 * Math.sin(t * 2);
    this.blob.position.x = this.avatar.position.x; this.blob.position.z = this.avatar.position.z;
    const kx = (this.keys.has('r') ? 1 : 0) - (this.keys.has('l') ? 1 : 0), kz = (this.keys.has('b') ? 1 : 0) - (this.keys.has('f') ? 1 : 0);
    if (this.enabled && (kx || kz)) {
      const run = this.keys.has('run'); this.fade(run ? 'run' : 'walk');
      this.step(new THREE.Vector3(kx, 0, kz).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.camYaw + this.userYaw), run ? 6.2 : 2.9, dt); this.checkPads();
    } else if (this.target) {
      const p = this.avatar.position; const d = this.target.clone().sub(p); d.y = 0; const dist = d.length();
      if (dist > 0.12) {
        const run = dist > 4; this.fade(run ? 'run' : 'walk');
        const moved = this.step(d.normalize(), run ? 6.2 : 2.9, dt);
        this.stuck = moved ? 0 : this.stuck + dt;
        if (this.stuck > 0.4) { this.target = null; this.pendingZone = null; this.fade('idle'); }
        else this.checkPads();
      } else { this.target = null; this.fade('idle'); this.checkPads(); }
    } else if (this.current !== 'idle') this.fade('idle');
    this.mixer.update(dt);
    // la caméra se tourne vers le mur de la zone où l'on se trouve (avec hystérésis)
    const ap = this.avatar.position, y0 = this.camYawTarget;
    if (ap.x < -12.5) this.camYawTarget = Math.PI / 2; else if (ap.x > 11.5 && ap.z < 9) this.camYawTarget = -Math.PI / 2;
    else if (ap.z > 10.4 && ap.x > 7) this.camYawTarget = Math.PI;
    else if ((y0 === Math.PI / 2 && ap.x > -11) || (y0 === -Math.PI / 2 && ap.x < 10) || (y0 === Math.PI && (ap.z < 9 || ap.x < 6))) this.camYawTarget = 0;
    let dyaw = this.camYawTarget - this.camYaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); this.camYaw += dyaw * (1 - Math.exp(-dt * 2.5));
    const yaw = this.camYaw + this.userYaw, el = this.baseElev + this.userPitch, dist = this.baseDist * this.zoomK;
    this.camOffset.set(0, Math.sin(el) * dist, Math.cos(el) * dist).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const fwd = new THREE.Vector3(0, 0, -1.2 * Math.min(1, this.zoomK)).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    // caméra derrière, gardée dans la pièce
    const want = this.avatar.position.clone().add(this.camOffset);
    want.x = THREE.MathUtils.clamp(want.x, -W + 0.6, W - 0.6); want.z = THREE.MathUtils.clamp(want.z, -D + 0.6, D - 0.6);
    this.camera.position.lerp(want, 1 - Math.exp(-dt * 4));
    this.camLook.lerp(this.avatar.position.clone().add(fwd).setY(1.3), 1 - Math.exp(-dt * 6));
    this.camera.lookAt(this.camLook);
    const now = performance.now(); if (now - (this.lastMini || 0) > 60) { this.lastMini = now; this.drawMinimap(); }
  }

  // ---------- mini-carte ----------
  drawMinimap() {
    const cv = document.querySelector('#minimap'); if (!cv || cv.hidden) return; const c = cv.getContext('2d');
    const sx = cv.width / (W * 2), sz = cv.height / (D * 2); const X = (x) => (x + W) * sx, Z = (z) => (z + D) * sz;
    c.clearRect(0, 0, cv.width, cv.height); c.fillStyle = 'rgba(4,10,18,.85)'; c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = 'rgba(120,200,255,.5)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, cv.width - 1, cv.height - 1);
    c.strokeStyle = 'rgba(92,225,255,.6)'; c.strokeRect(X(-8), Z(-D), 16 * sx, (D - 7.2) * sz);
    c.font = '600 10px "Space Grotesk Variable", sans-serif'; c.textAlign = 'center';
    for (const z of ZONES) { c.fillStyle = z.color; c.beginPath(); c.arc(X(z.pos[0]), Z(z.pos[1]), 4, 0, 7); c.fill(); c.fillText(z.name, X(z.pos[0]) + (z.id === 'pc' ? 30 : z.id === 'about' ? -24 : 0), Z(z.pos[1]) + (z.id === 'mind' ? 14 : z.id === 'contact' ? -8 : 4)); }
    const p = this.avatar.position; c.save(); c.translate(X(p.x), Z(p.z)); c.rotate(-this.avatar.rotation.y + Math.PI);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -6); c.lineTo(4.5, 5); c.lineTo(-4.5, 5); c.closePath(); c.fill(); c.restore();
  }
  zoneFromMinimap(px, py, cv) { const x = (px / cv.width) * W * 2 - W, z = (py / cv.height) * D * 2 - D; return ZONES.reduce((b, q) => (Math.hypot(q.pos[0] - x, q.pos[1] - z) < Math.hypot(b.pos[0] - x, b.pos[1] - z) ? q : b)); }

  headWorld() { const v = new THREE.Vector3(); (this.head || this.avatar).getWorldPosition(v); return v; }
}

function wrap(c, text, x, y, maxW, lh) { let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); line = w; y += lh; } else line = t; } c.fillText(line, x, y); }
function round(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
