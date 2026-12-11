import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { hologramMaterial } from './holo.js';

// Le « monde PC » : sol de circuits, tours de données, 4 zones, avatar hologramme qui marche vers le clic.
export const ZONES = [
  { id: 'mind', name: 'Compétences', sub: 'entrer dans mon cerveau', pos: [0, -16], color: '#5ce1ff' },
  { id: 'projects', name: 'Projets', sub: '4 réalisations', pos: [16, -3], color: '#ffc46b' },
  { id: 'about', name: 'Parcours', sub: 'qui je suis', pos: [-16, -3], color: '#a78bfa' },
  { id: 'contact', name: 'Contact', sub: 'travaillons ensemble', pos: [0, 13], color: '#34d399' },
];

export class World {
  constructor(onZone) {
    this.onZone = onZone;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02050b');
    this.scene.fog = new THREE.FogExp2('#02050b', 0.022);
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 400);
    this.camera.position.set(0, 7, 13);
    this.clock = 0;
    this.target = null; this.pendingZone = null; this.enabled = false;
    this.camOffset = new THREE.Vector3(0, 4.4, 8);
    this.camLook = new THREE.Vector3();
    this.pickables = [];
    // clavier : flèches / ZQSD / WASD, Maj pour courir
    this.keys = new Set(); this.insideZone = null;
    const map = { ArrowUp: 'f', KeyW: 'f', KeyZ: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', KeyQ: 'l', ArrowRight: 'r', KeyD: 'r' };
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input,textarea')) return;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.add('run');
      const k = map[e.code]; if (!k || !this.enabled) return;
      e.preventDefault(); this.keys.add(k); this.target = null; this.pendingZone = null;
    });
    addEventListener('keyup', (e) => { const k = map[e.code]; if (k) this.keys.delete(k); if (e.code.startsWith('Shift')) this.keys.delete('run'); });
    addEventListener('blur', () => this.keys.clear());
    this.buildFloor(); this.buildTowers(); this.buildZones(); this.buildParticles(); this.buildCursor();
  }

  async load(onProgress) {
    const gltf = await new GLTFLoader().loadAsync('./assets/Xbot.glb', (e) => e.total && onProgress?.(e.loaded / e.total));
    const avatar = gltf.scene;
    this.holo = hologramMaterial();
    avatar.traverse((o) => { if (o.isMesh) { o.material = this.holo; o.frustumCulled = false; } });
    this.avatar = avatar; this.scene.add(avatar);
    this.head = avatar.getObjectByName('mixamorigHead');
    this.mixer = new THREE.AnimationMixer(avatar);
    const clip = (n) => gltf.animations.find((a) => a.name === n);
    this.actions = { idle: this.mixer.clipAction(clip('idle')), walk: this.mixer.clipAction(clip('walk')), run: this.mixer.clipAction(clip('run')) };
    Object.values(this.actions).forEach((a) => { a.play(); a.setEffectiveWeight(0); });
    this.actions.idle.setEffectiveWeight(1); this.current = 'idle';
    // socle de téléportation
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.78, 64), new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 0.8 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; this.spawnRing = ring; this.scene.add(ring);
  }

  buildFloor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      extensions: { derivatives: true },
      vertexShader: `varying vec2 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vP;
        float line(vec2 p, float s, float w){ vec2 q = p/s; vec2 g = abs(fract(q-0.5)-0.5)/fwidth(q); return 1.0 - min(min(g.x,g.y)/w, 1.0); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          float d = length(vP);
          float minor = line(vP, 1.0, 1.0) * 0.10;
          float major = line(vP, 8.0, 1.6) * 0.45;
          // pistes de circuit : segments aléatoires par cellule de 4 m
          vec2 cell = floor(vP/4.0); vec2 f = fract(vP/4.0);
          float r = h(cell);
          float trace = 0.0;
          if (r > 0.55) trace = smoothstep(0.03, 0.0, abs(f.y - fract(r*7.0)*0.8-0.1)) * step(0.15, f.x) * step(f.x, 0.85);
          else if (r > 0.25) trace = smoothstep(0.03, 0.0, abs(f.x - fract(r*5.0)*0.8-0.1)) * step(0.15, f.y) * step(f.y, 0.85);
          float pad = smoothstep(0.09, 0.05, length(f - vec2(0.85, fract(r*7.0)*0.8+0.1))) * step(0.55, r);
          // impulsions qui voyagent sur les grandes lignes
          float pulse = line(vP, 8.0, 1.6) * pow(max(0.0, sin((vP.x + vP.y) * 0.08 - uTime * 2.0 + h(floor(vP/8.0)) * 6.28)), 24.0) * 1.6;
          float ring = smoothstep(0.02, 0.0, abs(fract(d * 0.05 - uTime * 0.12) - 0.5)) * 0.35;
          vec3 c = vec3(0.10, 0.55, 1.0) * (minor + major * 0.8 + trace * 0.25 + pad * 0.45) + vec3(0.35, 0.9, 1.0) * (pulse + ring * step(d, 60.0));
          float fade = exp(-d * 0.028);
          gl_FragColor = vec4(c * fade + vec3(0.0, 0.015, 0.03), 1.0);
        }`,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat);
    floor.rotation.x = -Math.PI / 2; floor.name = 'floor';
    this.floor = floor; this.floorMat = mat; this.scene.add(floor);
  }

  buildTowers() {
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
    const edges = new THREE.EdgesGeometry(g);
    const bodyMat = new THREE.MeshBasicMaterial({ color: '#04101e', transparent: true, opacity: 0.85 });
    const rnd = mulberry32(7);
    const group = new THREE.Group();
    for (let i = 0; i < 140; i++) {
      const a = rnd() * Math.PI * 2, d = 26 + rnd() * 70;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const w = 1.5 + rnd() * 4, h = 3 + Math.pow(rnd(), 2) * 34;
      const m = new THREE.Mesh(g, bodyMat); m.position.set(x, 0, z); m.scale.set(w, h, w * (0.6 + rnd()));
      const hue = rnd() < 0.15 ? new THREE.Color('#ffc46b') : new THREE.Color('#2fb6ff');
      const l = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: hue, transparent: true, opacity: 0.25 + rnd() * 0.5 }));
      m.add(l); group.add(m);
      // fenêtres de données : bandes lumineuses
      if (h > 10) {
        const band = new THREE.Mesh(new THREE.PlaneGeometry(1.002, 0.04), new THREE.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
        band.position.set(0, 0.2 + rnd() * 0.7, 0.501); m.add(band);
      }
    }
    this.towers = group; this.scene.add(group);
  }

  buildZones() {
    this.zones = ZONES.map((z) => {
      const grp = new THREE.Group(); grp.position.set(z.pos[0], 0, z.pos[1]);
      const color = new THREE.Color(z.color);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.15, 6), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.25) }));
      pad.position.y = 0.075; pad.userData.zone = z.id; grp.add(pad); this.pickables.push(pad);
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(2.8, 2.8, 0.16, 6)), new THREE.LineBasicMaterial({ color }));
      rim.position.y = 0.08; grp.add(rim);
      // colonne de lumière
      const beamMat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: color }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uTime; varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 2.0) * (0.35 + 0.15*sin(vUv.y*40.0 - uTime*3.0)); gl_FragColor = vec4(uColor * a, a); }`,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 9, 6, 1, true), beamMat); beam.position.y = 4.6; grp.add(beam);
      // objet holographique flottant
      const icon = this.zoneIcon(z.id, color); icon.position.y = 3.2; grp.add(icon);
      // étiquette HTML
      const el = document.createElement('div'); el.className = 'zone-label'; el.innerHTML = `${z.name}<small>${z.sub}</small>`;
      el.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.goToZone(z.id); });
      const label = new CSS2DObject(el); label.position.set(0, 6.2, 0); grp.add(label);
      this.scene.add(grp);
      return { ...z, grp, icon, beamMat };
    });
  }

  zoneIcon(id, color) {
    const wire = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.85 });
    const solid = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.35), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.Group();
    if (id === 'mind') {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 2), wire); b.scale.set(1, 0.8, 1.25); g.add(b);
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), solid); g.add(c);
    } else if (id === 'projects') {
      for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.05), i === 1 ? solid : wire); s.position.set((i - 1) * 0.5, (i - 1) * 0.25, (i - 1) * -0.5); g.add(s); }
    } else if (id === 'about') {
      for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.8 + i * 0.6, 6), wire); s.position.set((i - 1) * 0.7, (0.8 + i * 0.6) / 2 - 0.6, 0); g.add(s); }
    } else {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 8, 48), wire); g.add(t);
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), solid); g.add(e);
    }
    return g;
  }

  buildParticles() {
    const n = 1400, pos = new Float32Array(n * 3), rnd = mulberry32(3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 120; pos[i * 3 + 1] = rnd() * 30; pos[i * 3 + 2] = (rnd() - 0.5) * 120; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#7fdcff', size: 0.08, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.dust);
  }

  buildCursor() {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 40), new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 0 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.03; this.cursor = m; this.scene.add(m);
  }

  // clic : sol ou zone
  click(ndc) {
    if (!this.enabled || !this.avatar) return;
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const hz = ray.intersectObjects(this.pickables, false)[0];
    if (hz) return this.goToZone(hz.object.userData.zone);
    const hf = ray.intersectObject(this.floor, false)[0];
    if (hf) { this.pendingZone = null; this.moveTo(hf.point); }
  }
  goToZone(id) {
    if (!this.enabled) return;
    const z = this.zones.find((q) => q.id === id);
    this.pendingZone = id; this.moveTo(z.grp.position.clone());
  }
  moveTo(p) {
    const c = new THREE.Vector3(p.x, 0, p.z); const lim = 90; c.clampLength(0, lim);
    this.target = c;
    this.cursor.position.set(c.x, 0.03, c.z); this.cursor.material.opacity = 1; this.cursor.scale.setScalar(1);
  }

  fade(name) {
    if (this.current === name) return;
    const from = this.actions[this.current], to = this.actions[name];
    to.reset().setEffectiveWeight(1).play(); to.crossFadeFrom(from, 0.3, true); this.current = name;
  }

  materialize(duration = 2.2) {
    this.holo.uniforms.uReveal.value = 0; this.revealT = 0; this.revealDur = duration;
  }

  update(dt) {
    this.clock += dt; const t = this.clock;
    this.floorMat.uniforms.uTime.value = t;
    this.zones.forEach((z, i) => { z.icon.rotation.y = t * 0.6 + i; z.icon.position.y = 3.2 + Math.sin(t * 1.4 + i) * 0.18; z.beamMat.uniforms.uTime.value = t; });
    this.dust.rotation.y = t * 0.01; this.dust.position.y = Math.sin(t * 0.2) * 0.5;
    if (this.cursor.material.opacity > 0) { this.cursor.material.opacity = Math.max(0, this.cursor.material.opacity - dt * 0.8); this.cursor.scale.multiplyScalar(1 + dt * 0.6); }
    if (!this.avatar) return;
    this.holo.uniforms.uTime.value = t;
    if (this.revealT !== undefined && this.revealT < this.revealDur) {
      this.revealT += dt; this.holo.uniforms.uReveal.value = (this.revealT / this.revealDur) * 2.1;
      if (this.revealT >= this.revealDur) this.holo.uniforms.uReveal.value = 10;
    }
    if (this.spawnRing) this.spawnRing.material.opacity = 0.2 + 0.15 * Math.sin(t * 2.5);
    // déplacement au clavier (relatif à la caméra)
    const kx = (this.keys.has('r') ? 1 : 0) - (this.keys.has('l') ? 1 : 0), kz = (this.keys.has('b') ? 1 : 0) - (this.keys.has('f') ? 1 : 0);
    if (this.enabled && (kx || kz)) {
      const d = new THREE.Vector3(kx, 0, kz).normalize();
      const run = this.keys.has('run'); this.fade(run ? 'run' : 'walk');
      this.avatar.position.addScaledVector(d, (run ? 5.2 : 2.2) * dt); this.avatar.position.clampLength(0, 90);
      let dy = Math.atan2(d.x, d.z) - this.avatar.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.avatar.rotation.y += dy * Math.min(1, dt * 10);
      const z = this.zones.find((q) => q.grp.position.distanceTo(this.avatar.position) < 2.4);
      if (z && this.insideZone !== z.id) { this.insideZone = z.id; this.keys.clear(); this.fade('idle'); this.onZone(z.id); }
      if (!z) this.insideZone = null;
    } else if (!this.target && this.current !== 'idle') this.fade('idle');
    if (this.target) {
      const p = this.avatar.position; const d = this.target.clone().sub(p); d.y = 0; const dist = d.length();
      const stopAt = this.pendingZone ? 0.6 : 0.08;
      if (dist > stopAt) {
        const run = dist > 7; this.fade(run ? 'run' : 'walk');
        const speed = run ? 5.2 : 1.9;
        const step = Math.min(dist, speed * dt); d.normalize();
        p.addScaledVector(d, step);
        const yaw = Math.atan2(d.x, d.z);
        let dy = yaw - this.avatar.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        this.avatar.rotation.y += dy * Math.min(1, dt * 10);
      } else {
        this.target = null; this.fade('idle');
        if (this.pendingZone) { const z = this.pendingZone; this.pendingZone = null; this.onZone(z); }
      }
    }
    this.mixer.update(dt);
    // caméra qui suit en douceur
    const want = this.avatar.position.clone().add(this.camOffset);
    this.camera.position.lerp(want, 1 - Math.exp(-dt * 3));
    this.camLook.lerp(this.avatar.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 1 - Math.exp(-dt * 5));
    this.camera.lookAt(this.camLook);
  }

  headWorld() { const v = new THREE.Vector3(); (this.head || this.avatar).getWorldPosition(v); return v; }
}

export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
