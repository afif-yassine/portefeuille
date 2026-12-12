// Intro en 3D temps réel : une Terre que l'on fait tourner à la souris, puis une descente continue,
// sans coupure, jusqu'à Paris et la tour Eiffel, puis jusqu'à ma rue.
// Aucune clé d'API : tout est embarqué dans le site.
//   - globe : NASA Blue Marble (domaine public)
//   - Paris : image satellite Copernicus Sentinel-2 du 17 août 2025, 0 % de nuages (≈ 9 m par pixel)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const D2R = THREE.MathUtils.DEG2RAD;
const R = 6371000;
// origine de la scène : pied de la tour Eiffel (X = est, Y = haut, -Z = nord)
const TOWER = { lat: 48.85837, lon: 2.29448 };
const TROCA = { lat: 48.86197, lon: 2.28776 }; // la caméra arrive depuis le Trocadéro
// deuxième étape : ma rue, Paris 20e (quartier Saint-Fargeau)
export const HOME = { lat: 48.86751, lon: 2.40438, dGround: 67, label: 'Paris 20e · Saint-Fargeau' };
// emprises des images de Paris (en degrés), identiques à celles du recadrage Sentinel-2
const NEAR = { url: './earth/paris-near.jpg', w: 2.10, e: 2.59, s: 48.70, n: 49.02, lift: 6 };
const WIDE = { url: './earth/paris-wide.jpg', w: 1.80, e: 2.92, s: 48.66, n: 49.40, lift: 3 };
const ss = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// repère local (est, haut, sud) au pied de la tour, calculé en double précision
const p0 = TOWER.lat * D2R, l0 = TOWER.lon * D2R;
const E_ = [-Math.sin(l0), Math.cos(l0), 0];
const N_ = [-Math.sin(p0) * Math.cos(l0), -Math.sin(p0) * Math.sin(l0), Math.cos(p0)];
const U_ = [Math.cos(p0) * Math.cos(l0), Math.cos(p0) * Math.sin(l0), Math.sin(p0)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// vecteur ECEF (sans translation) → repère local
const rot = (v, out = new THREE.Vector3()) => out.set(dot(E_, v), dot(U_, v), -dot(N_, v));
function geoLocal(lat, lon, h, out = new THREE.Vector3()) {
  const p = lat * D2R, l = lon * D2R, r = R + h;
  const v = [r * Math.cos(p) * Math.cos(l), r * Math.cos(p) * Math.sin(l), r * Math.sin(p)];
  rot(v, out); out.y -= R; // l'origine est à la surface
  return out;
}

export class Earth {
  constructor(renderer) {
    this.renderer = renderer;
    this.available = true;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#000000');
    this.scene.fog = new THREE.FogExp2('#9dbbd8', 0);
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 1, 1.6e8);
    this.phase = 'idle'; // globe | flight | paris
    this.C = new THREE.Vector3(0, -R, 0);
    this.N = rot([0, 0, 1]).normalize();
    this.buildSky();
  }

  // ---------- étoiles + halo atmosphérique ----------
  buildSky() {
    const n = 3500, p = new Float32Array(n * 3), rnd = mulberry(7);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      p.set([s * Math.cos(a), u, s * Math.sin(a)], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -1; this.scene.add(this.stars);
    this.atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.03, 128, 64), new THREE.ShaderMaterial({
      uniforms: { uO: { value: 1 } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uO; varying vec3 vN; void main(){ float i = pow(max(0.0, 0.74 - dot(vN, vec3(0.0,0.0,1.0))), 3.2); gl_FragColor = vec4(vec3(0.32,0.58,1.0) * i * 1.6 * uO, 1.0); }',
    }));
    this.atmo.position.copy(this.C); this.atmo.frustumCulled = false; this.atmo.renderOrder = 3; this.scene.add(this.atmo);
  }

  // ---------- chargement ----------
  init() {
    if (this.loading) return this.loading;
    const loader = new THREE.TextureLoader(), aniso = this.renderer.capabilities.getMaxAnisotropy();
    const load = (url) => new Promise((res) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; res(t); }, undefined, () => res(null)));
    this.loading = Promise.all([load('./earth/blue-marble.jpg'), load(WIDE.url), load(NEAR.url)]).then(([globe, wide, near]) => {
      if (!globe) return false;
      this.buildGlobe(globe);
      const feather = featherTexture();
      if (wide) this.wide = this.buildPatch(WIDE, wide, feather, 1);
      if (near) this.near = this.buildPatch(NEAR, near, feather, 2);
      this.buildTower();
      this.buildControls();
      return true;
    });
    return this.loading;
  }
  ready(timeout = 20000) {
    return Promise.race([this.init(), new Promise((res) => setTimeout(() => res(false), timeout))]);
  }

  buildGlobe(tex) {
    // SphereGeometry : pôles sur Y, longitude 0 sur +X, 90° E sur -Z → on l'oriente dans le repère local
    const m = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 128), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const x = rot([1, 0, 0]), y = rot([0, 0, 1]), z = rot([0, -1, 0]);
    m.matrixAutoUpdate = false; m.matrix.makeBasis(x, y, z).setPosition(this.C);
    m.renderOrder = 0; this.scene.add(m); this.globeMesh = m;
  }

  // plaque d'image satellite posée sur la sphère (sommets calculés en double précision, autour de l'origine)
  buildPatch(b, tex, feather, order) {
    const n = 96, pos = new Float32Array((n + 1) * (n + 1) * 3), uv = new Float32Array((n + 1) * (n + 1) * 2), idx = [], v = new THREE.Vector3();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const k = j * (n + 1) + i, u = i / n, w = j / n;
      geoLocal(b.s + (b.n - b.s) * w, b.w + (b.e - b.w) * u, b.lift, v);
      pos.set([v.x, v.y, v.z], k * 3); uv.set([u, w], k * 2);
      if (i < n && j < n) idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeBoundingSphere();
    // dessinée par-dessus le globe (dont les facettes passent sous la vraie surface), dans l'ordre
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaMap: feather, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = order;
    const mid = geoLocal((b.s + b.n) / 2, (b.w + b.e) / 2, 0);
    mesh.userData = { n: mid.clone().sub(this.C).normalize() };
    this.scene.add(mesh); return mesh;
  }

  // tour Eiffel holographique (≈ 330 m) : quatre arêtes galbées, deux plateformes
  buildTower() {
    const prof = [[0, 63], [57, 41], [115, 21], [180, 11], [276, 5], [300, 3], [330, 0.5]];
    const pts = []; for (let i = 0; i < prof.length - 1; i++) for (let s = 0; s < 6; s++) {
      const a = prof[i], b = prof[i + 1], t = s / 6, e = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
      pts.push(new THREE.Vector2(a[1] + (b[1] - a[1]) * e, a[0] + (b[0] - a[0]) * t));
    }
    pts.push(new THREE.Vector2(0.5, 330));
    const lathe = new THREE.LatheGeometry(pts, 4); lathe.rotateY(Math.PI / 4);
    const col = '#7fe9ff', g = new THREE.Group();
    g.add(new THREE.Mesh(lathe, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(lathe, 1), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.9, toneMapped: false }));
    g.add(lines);
    for (const [h, w] of [[57, 41 * 2.1], [115, 21 * 2.2], [276, 12]]) {
      const box = new THREE.BoxGeometry(w, 5, w);
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(box), lines.material); l.position.y = h; g.add(l);
    }
    // l'axe nord–sud de la tour est tourné d'environ 43° par rapport au nord
    g.rotation.y = -43 * D2R; g.position.y = 1;
    g.traverse((o) => { o.renderOrder = 4; });
    this.scene.add(g); this.tower = g;
  }

  buildControls() {
    const el = this.renderer.domElement;
    this.globe = new OrbitControls(this.camera, el);
    Object.assign(this.globe, { enabled: false, enableDamping: true, dampingFactor: 0.06, enablePan: false, rotateSpeed: 0.45, zoomSpeed: 0.7, minDistance: R * 1.12, maxDistance: R * 5 });
    this.globe.target.copy(this.C);
    this.orbit = new OrbitControls(this.camera, el);
    Object.assign(this.orbit, { enabled: false, enableDamping: true, dampingFactor: 0.06, enablePan: false, minDistance: 500, maxDistance: 6000, maxPolarAngle: 1.3, autoRotateSpeed: 0.35 });
    this.orbit.addEventListener('start', () => { this.orbit.autoRotate = false; this.touched = performance.now(); });
    el.addEventListener('pointerdown', () => { this.touched = performance.now(); });
    el.addEventListener('wheel', () => { this.touched = performance.now(); }, { passive: true });
  }

  // ---------- repères géographiques ----------
  geo(lat, lon, h, target = new THREE.Vector3()) { return geoLocal(lat, lon, h, target); }
  carto(p) {
    const d = p.clone().sub(this.C), r = d.length();
    // repère local → ECEF
    const v = [E_[0] * d.x + U_[0] * d.y - N_[0] * d.z, E_[1] * d.x + U_[1] * d.y - N_[1] * d.z, E_[2] * d.x + U_[2] * d.y - N_[2] * d.z];
    return { lat: Math.asin(v[2] / r) / D2R, lon: Math.atan2(v[1], v[0]) / D2R, h: r - R };
  }
  center() { return this.C.clone(); }
  north() { return this.N.clone(); }

  // ---------- phases ----------
  startGlobe() {
    this.phase = 'globe'; this.orbit.enabled = false; this.touched = performance.now();
    this.camera.position.copy(this.geo(31, 9, 1.75e7));
    this.camera.up.copy(this.N); this.camera.lookAt(this.C);
    this.globe.target.copy(this.C); this.globe.update(); this.globe.enabled = true;
    this.camera.updateMatrixWorld();
  }

  fly(duration = 10, onDone) {
    if (this.phase === 'flight' || this.phase === 'paris') return;
    this.phase = 'flight'; this.globe.enabled = false;
    const cam = this.camera;
    const T = new THREE.Vector3(0, 120, 0); // point visé : la tour, à mi-hauteur
    const back = this.geo(TROCA.lat, TROCA.lon, 0).sub(this.geo(TOWER.lat, TOWER.lon, 0)); back.y = 0; back.normalize();
    const up = new THREE.Vector3(0, 1, 0), k = 1.25, END = 1100, SW = 30000;
    // trajectoire finale (dans le plan local de Paris) en fonction de la hauteur L au-dessus du sol
    const near = (L, out) => out.set(0, 0, 0).addScaledVector(back, k * (L - END) + 1500).addScaledVector(up, L);
    const S = near(SW, new THREE.Vector3()), sC = this.carto(S);
    const c0 = this.carto(cam.position), q0 = cam.quaternion.clone();
    const h0 = Math.max(c0.h, SW * 2), lnA = Math.log(h0), lnB = Math.log(END);
    const C = this.C, N = this.N, tmp = new THREE.PerspectiveCamera(), P = new THREE.Vector3(), Lk = new THREE.Vector3();
    let dLon = sC.lon - c0.lon; dLon = ((dLon + 540) % 360) - 180;
    this.flight = { t0: performance.now(), dur: duration * 1000, onDone, step: (t) => {
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // easeInOutCubic
      const L = Math.exp(lnA + (lnB - lnA) * e);
      if (L > SW) {
        const a = (lnA - Math.log(L)) / (lnA - Math.log(SW)); const ea = a * a * (3 - 2 * a);
        this.geo(c0.lat + (sC.lat - c0.lat) * ea, c0.lon + dLon * ea, L, P);
      } else near(L, P);
      cam.position.copy(P);
      // regard : centre de la Terre → la tour ; haut : axe nord → vertical local
      const w = ss(2.2e6, 8e4, L);
      const dirA = C.clone().sub(P).normalize(), dirB = T.clone().sub(P).normalize();
      Lk.copy(dirA).lerp(dirB, w).normalize().add(P);
      tmp.position.copy(P); tmp.up.copy(N).lerp(up, ss(3e5, 2e4, L)).normalize(); tmp.lookAt(Lk);
      cam.quaternion.copy(tmp.quaternion);
      if (t < 0.18) cam.quaternion.slerpQuaternions(q0, tmp.quaternion, ss(0, 0.18, t));
    } };
  }

  landed(target = new THREE.Vector3(0, 120, 0)) {
    this.phase = 'paris'; this.flight = null; this.camera.up.set(0, 1, 0);
    this.orbit.target.copy(target); this.orbit.enabled = true; this.orbit.autoRotate = true; this.orbit.update();
    this.touched = performance.now();
  }

  // vol de la tour Eiffel jusqu'à ma rue : on monte, on traverse Paris, on redescend
  flyHome(duration = 9, onDone) {
    if (this.phase !== 'paris') return;
    this.phase = 'flight'; this.orbit.enabled = false;
    const cam = this.camera, P0 = cam.position.clone(), L0 = this.orbit.target.clone();
    const T1 = this.geo(HOME.lat, HOME.lon, 0);
    const back = L0.clone().sub(T1).setY(0).normalize();
    const E = T1.clone().addScaledVector(back, 1400).add(new THREE.Vector3(0, 950, 0));
    this.homePin(T1);
    const look = new THREE.Vector3(), P = new THREE.Vector3();
    this.flight = { t0: performance.now(), dur: duration * 1000, step: (t) => {
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      P.lerpVectors(P0, E, e); P.y += Math.sin(Math.PI * e) * 1600;
      cam.position.copy(P); look.lerpVectors(L0, T1, ss(0.12, 0.7, t)); cam.up.set(0, 1, 0); cam.lookAt(look);
    } };
    this.flightDone = () => { this.landed(T1); onDone && onDone(); };
  }

  // repère lumineux planté sur ma rue : faisceau + anneau au sol
  homePin(base) {
    if (this.pin) return;
    const g = new THREE.Group(); g.position.copy(base);
    const mat = new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(5, 10, 420, 24, 1, true), mat); beam.position.y = 210; g.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(30, 42, 64), mat.clone()); ring.rotation.x = -Math.PI / 2; ring.position.y = 8; g.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); dot.position.y = 424; g.add(dot);
    g.traverse((o) => { o.renderOrder = 4; });
    g.userData.ring = ring; this.scene.add(g); this.pin = g;
  }

  stop() { this.phase = 'idle'; this.flight = null; this.flightDone = null; if (this.globe) this.globe.enabled = false; if (this.orbit) this.orbit.enabled = false; }

  // ---------- boucle ----------
  update() {
    if (!this.globeMesh) return;
    const cam = this.camera;
    if (this.phase === 'globe') this.globe.update();
    if (this.flight) {
      const t = Math.min(1, (performance.now() - this.flight.t0) / this.flight.dur);
      this.flight.step(t);
      if (t >= 1) {
        if (this.flightDone) { const d = this.flightDone; this.flightDone = null; this.flight = null; d(); }
        else { const cb = this.flight.onDone; this.landed(); cb && cb(); }
      }
    }
    if (this.phase === 'paris') this.orbit.update();
    if (this.pin) { const k = (performance.now() / 1400) % 1, r = this.pin.userData.ring; r.scale.setScalar(1 + k * 2.2); r.material.opacity = 0.7 * (1 - k); }
    // atmosphère, ciel, brume, étoiles selon l'altitude
    const rel = cam.position.clone().sub(this.C), dist = rel.length(), h = Math.max(1, dist - R);
    cam.near = Math.max(0.5, h * 0.04); cam.far = Math.max(8e4, Math.sqrt(2 * R * h) * 1.25 + h * 1.6); cam.updateProjectionMatrix();
    const sky = ss(9e4, 6e3, h);
    this.scene.background.setRGB(0.004 + 0.5 * sky, 0.006 + 0.64 * sky, 0.014 + 0.86 * sky);
    this.scene.fog.color.copy(this.scene.background); this.scene.fog.density = 2.5e-5 * Math.min(1, 1500 / h);
    this.atmo.material.uniforms.uO.value = ss(5e4, 6e5, h);
    this.stars.position.copy(cam.position); this.stars.scale.setScalar(cam.far * 0.92); this.stars.material.opacity = ss(8e4, 5e5, h);
    // images de Paris : fondu selon l'altitude, cachées quand Paris est derrière l'horizon
    for (const [p, a, b] of [[this.wide, 1.6e6, 4e5], [this.near, 1.5e5, 5e4]]) {
      if (!p) continue;
      const facing = rel.dot(p.userData.n) / dist; // cos de l'angle caméra / Paris vu du centre
      const vis = ss(R / dist - 0.002, R / dist + 0.01, facing);
      p.material.opacity = ss(a, b, h) * vis; p.visible = p.material.opacity > 0.003;
    }
    if (this.tower) this.tower.visible = h < 6e4;
    cam.updateMatrixWorld();
  }

  attributions() {
    return 'NASA Blue Marble · contient des données Copernicus Sentinel-2 modifiées (2025)';
  }
}

// bords adoucis pour fondre les images de Paris dans le globe
function featherTexture() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
  const x = c.getContext('2d'), img = x.createImageData(s, s);
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const u = (i + 0.5) / s, v = (j + 0.5) / s, d = Math.min(u, 1 - u, v, 1 - v);
    const a = Math.round(255 * ss(0, 0.12, d)), k = (j * s + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = a; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
