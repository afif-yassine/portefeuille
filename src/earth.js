// Intro en 3D temps réel : la vraie Terre (Google Photorealistic 3D Tiles) que l'on fait tourner à la souris,
// puis une descente continue, sans coupure, jusqu'à Paris et la tour Eiffel.
import * as THREE from 'three';
import { TilesRenderer, GlobeControls } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin } from '3d-tiles-renderer/core/plugins';
import { TilesFadePlugin, TileCompressionPlugin, GLTFExtensionsPlugin, ReorientationPlugin } from '3d-tiles-renderer/three/plugins';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const D2R = THREE.MathUtils.DEG2RAD;
const R = 6371000;
// origine de la scène : pied de la tour Eiffel (X = ouest, Y = haut, Z = nord)
const TOWER = { lat: 48.85837, lon: 2.29448 };
const TROCA = { lat: 48.86197, lon: 2.28776 }; // la caméra arrive depuis le Trocadéro
// deuxième étape : ma rue, Paris 20e (quartier Saint-Fargeau) ; sol ≈ 67 m plus haut qu'au Champ-de-Mars
export const HOME = { lat: 48.86751, lon: 2.40438, dGround: 67, label: 'Paris 20e · Saint-Fargeau' };
const ss = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Earth {
  constructor(renderer) {
    this.renderer = renderer;
    this.key = import.meta.env.VITE_GOOGLE_TILES_KEY || '';
    this.available = !!this.key;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#000000');
    this.scene.fog = new THREE.FogExp2('#9dbbd8', 0);
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 1, 1.6e8);
    this.phase = 'idle'; // globe | flight | paris
    this.ground = 35 + 45; // altitude ellipsoïdale du sol à Paris, affinée par lancer de rayon
    this._v = new THREE.Vector3(); this._m = new THREE.Matrix4();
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
    this.atmo.frustumCulled = false; this.scene.add(this.atmo);
  }

  // ---------- tuiles ----------
  init() {
    if (this.tiles || !this.available) return;
    const tiles = new TilesRenderer();
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: this.key, autoRefreshToken: true }));
    tiles.registerPlugin(new TileCompressionPlugin());
    tiles.registerPlugin(new TilesFadePlugin());
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: new DRACOLoader().setDecoderPath('./draco/') }));
    tiles.registerPlugin(new ReorientationPlugin({ lat: TOWER.lat * D2R, lon: TOWER.lon * D2R, height: 0 }));
    tiles.lruCache.maxBytesSize = 0.8 * 1024 ** 3;
    tiles.addEventListener('load-model', ({ scene }) => scene.traverse((o) => { if (o.material) { o.material.toneMapped = false; } }));
    tiles.addEventListener('load-root-tileset', () => { this.rootReady = true; });
    tiles.addEventListener('load-error', () => { this.errors = (this.errors || 0) + 1; });
    this.scene.add(tiles.group);
    tiles.setCamera(this.camera); tiles.setResolutionFromRenderer(this.camera, this.renderer);
    this.tiles = tiles;
    this.globe = new GlobeControls(this.scene, this.camera, this.renderer.domElement, null);
    this.globe.enableDamping = true; this.globe.setEllipsoid(tiles.ellipsoid, tiles.group);
    this.globe.enabled = false;
    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.enabled = false; this.orbit.enableDamping = true; this.orbit.dampingFactor = 0.06; this.orbit.enablePan = false;
    this.orbit.minDistance = 120; this.orbit.maxDistance = 3200; this.orbit.maxPolarAngle = 1.42; this.orbit.autoRotateSpeed = 0.35;
    this.orbit.addEventListener('start', () => { this.orbit.autoRotate = false; this.touched = performance.now(); });
    this.renderer.domElement.addEventListener('pointerdown', () => { this.touched = performance.now(); });
    this.renderer.domElement.addEventListener('wheel', () => { this.touched = performance.now(); }, { passive: true });
  }
  // attend la racine du jeu de tuiles (false si la clé est refusée ou le réseau absent)
  ready(timeout = 12000) {
    this.init(); if (!this.tiles) return Promise.resolve(false);
    const t0 = performance.now();
    return new Promise((res) => {
      const tick = () => {
        this.tiles.setCamera(this.camera); this.tiles.update();
        if (this.rootReady) return res(true);
        if (this.errors || performance.now() - t0 > timeout) return res(false);
        setTimeout(tick, 120);
      };
      tick();
    });
  }

  // ---------- repères géographiques ----------
  geo(lat, lon, h, target = new THREE.Vector3()) {
    this.tiles.ellipsoid.getCartographicToPosition(lat * D2R, lon * D2R, h, target);
    return target.applyMatrix4(this.tiles.group.matrixWorld);
  }
  carto(p) {
    const loc = p.clone().applyMatrix4(this._m.copy(this.tiles.group.matrixWorld).invert()), c = {};
    this.tiles.ellipsoid.getPositionToCartographic(loc, c);
    return { lat: c.lat / D2R, lon: c.lon / D2R, h: c.height };
  }
  center() { return new THREE.Vector3().applyMatrix4(this.tiles.group.matrixWorld); }
  north() { return new THREE.Vector3(0, 0, 1).transformDirection(this.tiles.group.matrixWorld); }

  // ---------- phases ----------
  startGlobe() {
    this.phase = 'globe'; this.tiles.errorTarget = 20; this.orbit.enabled = false; this.globe.enabled = true; this.touched = performance.now();
    const c = this.center();
    this.camera.position.copy(this.geo(31, 9, 1.75e7));
    this.camera.up.copy(this.north()); this.camera.lookAt(c);
    this.camera.updateMatrixWorld();
  }

  fly(duration = 10, onDone) {
    if (this.phase === 'flight' || this.phase === 'paris') return;
    this.phase = 'flight'; this.globe.enabled = false;
    const cam = this.camera;
    const T = new THREE.Vector3(0, this.ground + 120, 0); // point visé : la tour, à mi-hauteur
    const back = this.geo(TROCA.lat, TROCA.lon, 0).sub(this.geo(TOWER.lat, TOWER.lon, 0)); back.y = 0; back.normalize();
    const up = new THREE.Vector3(0, 1, 0), k = 1.25, END = 200, SW = 30000;
    // trajectoire finale (dans le plan local de Paris) en fonction de la hauteur L au-dessus du sol
    const near = (L, out) => out.copy(T).setY(this.ground).addScaledVector(back, k * (L - END) + 760).addScaledVector(up, L);
    const S = near(SW, new THREE.Vector3()), sC = this.carto(S);
    const c0 = this.carto(cam.position), q0 = cam.quaternion.clone();
    const h0 = Math.max(c0.h - this.ground, SW * 2), lnA = Math.log(h0), lnB = Math.log(END);
    const C = this.center(), N = this.north(), tmp = new THREE.PerspectiveCamera(), P = new THREE.Vector3(), Lk = new THREE.Vector3();
    let dLon = sC.lon - c0.lon; dLon = ((dLon + 540) % 360) - 180;
    const st = { t: 0 };
    this.flight = { t0: performance.now(), dur: duration * 1000, onDone, step: (t) => {
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // easeInOutCubic
      const L = Math.exp(lnA + (lnB - lnA) * e);
      if (L > SW) {
        const a = (lnA - Math.log(L)) / (lnA - Math.log(SW)); const ea = a * a * (3 - 2 * a);
        this.geo(c0.lat + (sC.lat - c0.lat) * ea, c0.lon + dLon * ea, L + this.ground, P);
      } else near(L, P);
      cam.position.copy(P);
      // regard : centre de la Terre → la tour ; haut : axe nord → vertical local
      const w = ss(2.2e6, 8e4, L);
      const dirA = C.clone().sub(P).normalize(), dirB = T.clone().sub(P).normalize();
      Lk.copy(dirA).lerp(dirB, w).normalize().add(P);
      tmp.position.copy(P); tmp.up.copy(N).lerp(up, ss(3e5, 2e4, L)).normalize(); tmp.lookAt(Lk);
      cam.quaternion.copy(tmp.quaternion);
      if (t < 0.18) cam.quaternion.slerpQuaternions(q0, tmp.quaternion, ss(0, 0.18, t));
      st.t = t;
    } };
  }

  landed(target = new THREE.Vector3(0, this.ground + 120, 0), probe = new THREE.Vector3(-190, 0, -160), lift = 120) {
    this.phase = 'paris'; this.flight = null; this.camera.up.set(0, 1, 0); this.tiles.errorTarget = 12;
    this.probeAt = probe; this.lift = lift;
    this.orbit.target.copy(target); this.orbit.enabled = true; this.orbit.autoRotate = true; this.orbit.update();
    this.touched = performance.now();
  }

  // vol de la tour Eiffel jusqu'à ma rue : on monte, on traverse Paris, on redescend
  flyHome(duration = 9, onDone) {
    if (this.phase !== 'paris') return;
    this.phase = 'flight'; this.orbit.enabled = false;
    const cam = this.camera, P0 = cam.position.clone(), L0 = this.orbit.target.clone();
    const T1 = this.geo(HOME.lat, HOME.lon, this.ground + HOME.dGround + 25);
    const back = L0.clone().sub(T1).setY(0).normalize();
    const E = T1.clone().addScaledVector(back, 330).add(new THREE.Vector3(0, 210, 0));
    this.homePin(T1.clone().setY(T1.y - 25));
    const look = new THREE.Vector3(), P = new THREE.Vector3();
    this.flight = { t0: performance.now(), dur: duration * 1000, onDone: () => { this.landed(T1, T1.clone().addScaledVector(back, 60), 25); onDone && onDone(); }, step: (t) => {
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      P.lerpVectors(P0, E, e); P.y += Math.sin(Math.PI * e) * 950;
      cam.position.copy(P); look.lerpVectors(L0, T1, ss(0.12, 0.7, t)); cam.up.set(0, 1, 0); cam.lookAt(look);
    } };
    // l'atterrissage final ne doit pas rappeler la cible de la tour
    const done = this.flight.onDone; this.flight.onDone = null; this.flightDone = done;
  }

  // repère lumineux planté sur ma rue : faisceau + anneau au sol
  homePin(base) {
    if (this.pin) return;
    const g = new THREE.Group(); g.position.copy(base);
    const mat = new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, 260, 24, 1, true), mat); beam.position.y = 130; g.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(9, 12, 64), mat.clone()); ring.rotation.x = -Math.PI / 2; ring.position.y = 2; g.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); dot.position.y = 262; g.add(dot);
    g.userData.ring = ring; this.scene.add(g); this.pin = g;
  }

  stop() { this.phase = 'idle'; this.flight = null; if (this.globe) this.globe.enabled = false; if (this.orbit) this.orbit.enabled = false; }

  // ---------- boucle ----------
  update(dt) {
    if (!this.tiles) return;
    const cam = this.camera;
    if (this.phase === 'globe') this.globe.update();
    if (this.flight) {
      const t = Math.min(1, (performance.now() - this.flight.t0) / this.flight.dur);
      this.flight.step(t);
      if (t >= 1) { if (this.flightDone) { const d = this.flightDone; this.flightDone = null; this.flight = null; d(); } else { const cb = this.flight.onDone; this.landed(); cb && cb(); } }
    }
    if (this.phase === 'paris') { this.orbit.update(); this.probeGround(); }
    if (this.pin) { const k = (performance.now() / 1400) % 1, r = this.pin.userData.ring; r.scale.setScalar(1 + k * 2.2); r.material.opacity = 0.7 * (1 - k); }
    // atmosphère, ciel, brume, étoiles selon l'altitude
    const h = Math.max(1, this.carto(cam.position).h - this.ground);
    cam.near = Math.max(0.5, h * 0.04); cam.far = Math.max(8e4, Math.sqrt(2 * R * h) * 1.25 + h * 1.6); cam.updateProjectionMatrix();
    const sky = ss(9e4, 6e3, h);
    this.scene.background.setRGB(0.004 + 0.5 * sky, 0.006 + 0.64 * sky, 0.014 + 0.86 * sky);
    this.scene.fog.color.copy(this.scene.background); this.scene.fog.density = 6e-5 * Math.min(1, 1500 / h);
    this.atmo.position.copy(this.center()); this.atmo.material.uniforms.uO.value = ss(5e4, 6e5, h);
    this.stars.position.copy(cam.position); this.stars.scale.setScalar(cam.far * 0.92); this.stars.material.opacity = ss(8e4, 5e5, h);
    cam.updateMatrixWorld();
    this.tiles.setCamera(cam); this.tiles.setResolutionFromRenderer(cam, this.renderer); this.tiles.update();
  }

  // hauteur réelle du sol au pied de la tour (pour bien cadrer la tour)
  probeGround() {
    const now = performance.now(); if (now - (this.lastProbe || 0) < 700) return; this.lastProbe = now;
    const pr = this.probeAt || new THREE.Vector3(-190, 0, -160);
    const ray = new THREE.Raycaster(new THREE.Vector3(pr.x, pr.y + 2000, pr.z), new THREE.Vector3(0, -1, 0)); ray.firstHitOnly = true;
    const hit = ray.intersectObject(this.tiles.group, true)[0];
    if (hit && Math.abs(hit.point.y - (pr.y || this.ground)) < 80) { const g = hit.point.y; this.orbit.target.y += (g + (this.lift ?? 120) - this.orbit.target.y) * 0.5; }
  }

  attributions() {
    if (!this.tiles) return '';
    return this.tiles.getAttributions().filter((a) => a.type === 'string').map((a) => a.value).join(' ');
  }
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
