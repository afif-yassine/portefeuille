import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { groups, skills, projects } from './content.js';
import { mulberry32 } from './office.js';

// Le cerveau : un vrai cerveau 3D (circonvolutions, scissures, cervelet) généré par le code.
// Un laser le révèle tranche par tranche, chaque lobe s'allume puis s'écarte : un lobe = un domaine de compétences.
// Au centre flottent les projets ; cliquer un projet allume les lobes et compétences qu'il utilise.
export const LOBES = [
  { id: 'frontal', name: 'Lobe frontal', role: 'la logique', group: 'back', dir: [0.22, 0.12, 0.75], card: [0, 0.35, 1] },
  { id: 'parietal', name: 'Lobe pariétal', role: 'la coordination', group: 'devops', dir: [0.22, 0.75, -0.18], card: [0, 1, -0.15] },
  { id: 'occipital', name: 'Lobe occipital', role: 'la vision', group: 'front', dir: [0.2, 0.08, -0.78], card: [0, 0.25, -1] },
  { id: 'temporal', name: 'Lobe temporal', role: 'la communication', group: 'soft', dir: [0.78, -0.38, 0.12], card: [0, -0.75, 0.65] },
];
const DIM = new THREE.Vector3(1.05, 0.86, 1.32); // demi-axes du cerveau (z = avant)

export class Mind {
  constructor(renderer, onPick) {
    this.onPick = onPick;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05070d');
    const pm = new THREE.PMREMGenerator(renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.22;
    this.camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 200);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true; this.controls.enablePan = false; this.controls.minDistance = 3.2; this.controls.maxDistance = 14;
    this.controls.autoRotate = true; this.controls.autoRotateSpeed = 0.35; this.controls.enabled = false;
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; });
    this.t = 0; this.labels = []; this.linkPairs = [];
    this.u = { uTime: { value: 0 }, uLaser: { value: 2 }, uExplode: { value: 0 } };
    this.buildLights(); this.buildBrain(); this.buildProjects(); this.buildLaser(); this.buildDust();
  }

  buildLights() {
    const key = new THREE.DirectionalLight('#fff1e8', 1.1); key.position.set(3, 4, 4); this.scene.add(key);
    const rim1 = new THREE.DirectionalLight('#5ce1ff', 1.3); rim1.position.set(-4, 1.5, -3); this.scene.add(rim1);
    const rim2 = new THREE.DirectionalLight('#b79bff', 0.8); rim2.position.set(4, -1, -4); this.scene.add(rim2);
    this.scene.add(new THREE.HemisphereLight('#bcd6ff', '#1a0e10', 0.25));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: '#070a12', roughness: 0.85, metalness: 0.2 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.4; this.scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.64, 128), new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 0.35, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -2.39; this.scene.add(ring); this.ring = ring;
  }

  // ---------- cerveau procédural ----------
  buildBrain() {
    const noise = new ImprovedNoise();
    const ridge = (x, y, z, f) => { const n = 1 - Math.abs(noise.noise(x * f, y * f, z * f)); return n * n; };
    const small = innerWidth < 700;
    const geo = new THREE.SphereGeometry(1, small ? 220 : 340, small ? 150 : 230);
    const pos = geo.attributes.position, n = pos.count;
    const lobeOf = new Uint8Array(n), side = new Int8Array(n), col = new Float32Array(n * 3), v = new THREE.Vector3();
    const tissueA = new THREE.Color('#cfa29d'), tissueB = new THREE.Color('#4a1f28');
    const sylv = (z) => -0.22 + 0.42 * (0.55 - z); // scissure de Sylvius (vue de côté)
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i);
      let { x, y, z } = v;
      let lobe;
      if (y < sylv(z) && z > -0.62 && y < 0.25) lobe = 3; else if (z < -0.58) lobe = 2; else if (z > 0.22 - 0.32 * y) lobe = 0; else lobe = 1;
      lobeOf[i] = lobe; side[i] = x >= 0 ? 1 : -1;
      let r = 1;
      if (y < -0.35) y = -0.35 + (y + 0.35) * 0.45; // base aplatie
      if (lobe === 3) r *= 1.04;
      if (z > 0.4) x *= 1 - (z - 0.4) * 0.18; // avant plus étroit
      // circonvolutions (bruit « ridged ») + scissures
      // sillons étroits et profonds entre des circonvolutions arrondies
      const n1 = noise.noise((x + 3.1) * 4.6, y * 4.6, z * 4.6), n2 = noise.noise(x * 9.5, (y + 7.7) * 9.5, z * 9.5);
      const s1 = Math.exp(-(n1 * n1) / 0.006), s2 = Math.exp(-(n2 * n2) / 0.008);
      const g = 1 - Math.min(1, s1 * 0.9 + s2 * 0.55);
      r *= 1 - s1 * 0.055 - s2 * 0.025 + 0.012 * Math.abs(n1);
      const above = y > sylv(z) ? 1 : 0;
      const dc = Math.abs(z - (0.22 - 0.32 * y)), ds = z > -0.62 ? Math.abs(y - sylv(z)) : 1, dp = Math.abs(z + 0.58);
      r *= 1 - 0.07 * Math.exp(-(dc * dc) / 0.0009) * above - 0.09 * Math.exp(-(ds * ds) / 0.0012) - 0.05 * Math.exp(-(dp * dp) / 0.001) * above;
      if (y > -0.3) r *= 1 - 0.16 * Math.exp(-(x * x) / 0.0022); // scissure inter-hémisphérique
      x *= 1 + 0.06 * Math.sign(x);
      pos.setXYZ(i, x * r * DIM.x, y * r * DIM.y, z * r * DIM.z);
      const c = tissueB.clone().lerp(tissueA, Math.pow(g, 0.7)); col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.brainGeo = geo;
    // un maillage par lobe et par hémisphère (8), qui partagent les sommets
    const idx = geo.index.array; this.lobes = []; this.lobeMeshes = [];
    const base = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.35, sheen: 0.25, sheenColor: new THREE.Color('#ff9aa2'), sheenRoughness: 0.6, side: THREE.DoubleSide });
    LOBES.forEach((L, li) => {
      const g0 = groups.find((g) => g.id === L.group); const color = new THREE.Color(g0.color);
      const lobe = { ...L, color, gData: g0, meshes: [], glow: 0, target: 0, center: new THREE.Vector3() };
      for (const s of [1, -1]) {
        const tri = [];
        for (let k = 0; k < idx.length; k += 3) { const a = idx[k]; if (lobeOf[a] === li && side[a] === s) tri.push(a, idx[k + 1], idx[k + 2]); }
        const g = new THREE.BufferGeometry(); for (const [k, at] of Object.entries(geo.attributes)) g.setAttribute(k, at); g.setIndex(tri);
        g.computeBoundingBox(); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, this.brainMaterial(base.clone(), color));
        m.userData.lobe = lobe; m.userData.dir = new THREE.Vector3(L.dir[0] * s, L.dir[1], L.dir[2]).normalize();
        this.scene.add(m); lobe.meshes.push(m); this.lobeMeshes.push(m);
        const bc = new THREE.Vector3(); g.boundingBox.getCenter(bc); lobe.center.addScaledVector(bc, 0.5);
      }
      this.lobes.push(lobe);
    });
    // enveloppe invisible et légère pour le survol et le clic (lancer de rayon sur ~1 500 triangles au lieu de 150 000)
    this.proxy = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ visible: false }));
    this.proxy.scale.copy(DIM).multiplyScalar(1.04); this.scene.add(this.proxy);
    // cœur lumineux : visible dans les fentes entre les lobes
    this.core = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: '#ff7a9a', toneMapped: false }));
    this.core.scale.set(DIM.x * 0.9, DIM.y * 0.82, DIM.z * 0.88); this.core.position.y = -0.02; this.scene.add(this.core);
    // cervelet (lamelles horizontales) + tronc cérébral
    const cg = new THREE.SphereGeometry(1, 160, 100), cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      v.fromBufferAttribute(cp, i); const r = 1 + 0.035 * Math.sin(v.y * 46 + Math.sin(v.x * 6) * 0.8) - 0.12 * Math.exp(-(v.x * v.x) / 0.004);
      cp.setXYZ(i, v.x * r * 0.62, v.y * r * 0.3, v.z * r * 0.4);
    }
    cg.computeVertexNormals();
    const neutral = new THREE.Color('#5ce1ff');
    this.cerebellum = new THREE.Mesh(cg, this.brainMaterial(new THREE.MeshPhysicalMaterial({ color: '#c98d8f', roughness: 0.5, clearcoat: 0.4, sheen: 0.5, sheenColor: new THREE.Color('#ffb3b8') }), neutral));
    this.cerebellum.position.set(0, -0.48, -0.88); this.scene.add(this.cerebellum);
    this.stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.9, 32), this.brainMaterial(new THREE.MeshPhysicalMaterial({ color: '#b8807f', roughness: 0.5, sheen: 0.4 }), neutral));
    this.stem.position.set(0, -0.85, -0.42); this.stem.rotation.x = 0.35; this.scene.add(this.stem);
    // étincelles synaptiques à la surface de chaque lobe
    const rnd = mulberry32(3), nrm = geo.attributes.normal, w = new THREE.Vector3();
    this.lobes.forEach((lobe) => lobe.meshes.forEach((m) => {
      const ix = m.geometry.index.array, N = Math.min(450, Math.floor(ix.length / 30)), p = new Float32Array(N * 3), sd = new Float32Array(N);
      for (let k = 0; k < N; k++) { const a = ix[Math.floor(rnd() * ix.length)]; v.fromBufferAttribute(pos, a).addScaledVector(w.fromBufferAttribute(nrm, a), 0.012); p.set([v.x, v.y, v.z], k * 3); sd[k] = rnd(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
      const sp = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { uTime: this.u.uTime, uLaser: this.u.uLaser, uC: { value: lobe.color }, uGlow: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'uniform float uTime; attribute float aSeed; varying float vA; varying float vY; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vY = (modelMatrix*vec4(position,1.)).y; float tw = pow(max(0., sin(uTime*(1.5+aSeed*2.5) + aSeed*60.)), 12.); vA = tw; gl_PointSize = (6. + aSeed*8.) * tw * (4.5 / -mv.z); gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'uniform vec3 uC; uniform float uGlow, uLaser; varying float vA; varying float vY; void main(){ if (vY < uLaser) discard; float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d)*vA; gl_FragColor = vec4(mix(vec3(0.75,0.95,1.), uC, 0.6)*a*(1.2+uGlow*2.), a); }',
      }));
      sp.frustumCulled = false; m.add(sp); m.userData.sparks = sp;
    }));
  }

  // matériau du cerveau : révélé par le laser, lueur de lobe, intérieur lumineux quand on l'écarte
  brainMaterial(mat, color) {
    mat.userData.u = { uLaser: this.u.uLaser, uGlowC: { value: color.clone() }, uGlow: { value: 0 }, uDim: { value: 0 } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, mat.userData.u);
      sh.vertexShader = 'varying vec3 vWorld;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uLaser, uGlow, uDim; uniform vec3 uGlowC; varying vec3 vWorld;\n' + sh.fragmentShader
        .replace('void main() {', 'void main() {\n float cut = vWorld.y - uLaser; if (cut < 0.0) discard;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45 + uGlowC * 0.55, clamp(uGlow, 0.0, 1.0) * 0.75);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float fres = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.5);
          totalEmissiveRadiance += uGlowC * uGlow * (0.08 + fres * 0.6);
          totalEmissiveRadiance += vec3(0.55, 0.95, 1.0) * smoothstep(0.06, 0.0, cut) * 2.5;
          if (!gl_FrontFacing) totalEmissiveRadiance += mix(vec3(0.9, 0.3, 0.38), uGlowC, 0.5) * 0.55;`)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb *= 1.0 - uDim * 0.65;');
    };
    return mat;
  }

  // ---------- projets (cristaux au centre) et cartes de compétences (une par lobe) ----------
  buildProjects() {
    this.crystals = [];
    const geo = new THREE.OctahedronGeometry(0.17, 0);
    projects.forEach((p, i) => {
      const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#fff3d6', emissive: '#ffc46b', emissiveIntensity: 0.9, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0 }));
      m.scale.set(1, 1.5, 1); m.userData.project = p; m.userData.a = (i / projects.length) * Math.PI * 2; this.scene.add(m); this.crystals.push(m);
      const el = document.createElement('div'); el.className = 'crystal-label'; el.innerHTML = `<b>${p.name}</b><span>${p.kind} · ${p.year}</span>`;
      el.addEventListener('click', () => { this.highlight(p.id); this.onPick({ kind: 'project', id: p.id }); });
      const lab = new CSS2DObject(el); lab.position.set(0, 0.3, 0); m.add(lab); lab.visible = false; m.userData.label = lab; m.userData.el = el; this.labels.push(lab);
    });
    this.linkMat = new THREE.LineBasicMaterial({ color: '#ffc46b', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.links = new THREE.LineSegments(new THREE.BufferGeometry(), this.linkMat); this.links.frustumCulled = false; this.scene.add(this.links);
    const ui = document.createElement('div'); ui.className = 'mind-ui'; ui.hidden = true;
    ui.innerHTML = '<svg class="mind-lines"></svg>'; document.body.appendChild(ui); this.ui = ui; this.svg = ui.querySelector('svg');
    const SLOT = { back: 'tl', front: 'tr', soft: 'bl', devops: 'br' };
    this.lobes.forEach((lobe) => {
      const list = skills.filter((s) => s.group === lobe.group);
      const el = document.createElement('div'); el.className = `lobe-card ${SLOT[lobe.group]}`; el.style.setProperty('--c', lobe.gData.color);
      el.innerHTML = `<p class="lc-k">${lobe.name} · ${lobe.role}</p><h3>${lobe.gData.name}</h3><ul>${list.map((s) => `<li><button data-skill="${s.id}"><span>${s.name}</span><i><em style="width:${s.level}%"></em></i><b>${s.level}</b></button></li>`).join('')}</ul>`;
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-skill]'); if (b) { this.highlight(b.dataset.skill); this.onPick({ kind: 'skill', id: b.dataset.skill }); } else { this.highlight(`g:${lobe.group}`); this.onPick({ kind: 'group', id: lobe.group }); } });
      el.addEventListener('pointerenter', () => { this.hoverLobe = lobe; }); el.addEventListener('pointerleave', () => { if (this.hoverLobe === lobe) this.hoverLobe = null; });
      ui.appendChild(el);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); line.setAttribute('stroke', lobe.gData.color); this.svg.appendChild(line);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', 4); dot.setAttribute('fill', lobe.gData.color); this.svg.appendChild(dot);
      const tagEl = document.createElement('div'); tagEl.className = 'lobe-tag'; tagEl.style.setProperty('--c', lobe.gData.color); tagEl.innerHTML = `<b>${lobe.name}</b><span>${lobe.role} → ${lobe.gData.name}</span>`;
      const tag = new CSS2DObject(tagEl); tag.visible = false; this.scene.add(tag); this.labels.push(tag);
      Object.assign(lobe, { cardEl: el, line, dot, tag, tagEl, cardDir: new THREE.Vector3(...lobe.card).normalize() });
    });
  }

  buildLaser() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.ShaderMaterial({
      uniforms: { uO: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uO; varying vec2 vUv; void main(){ float d = length(vUv-0.5); float a = smoothstep(0.5,0.05,d) * uO * 0.22; float ring = smoothstep(0.01,0.0,abs(d-0.46)) * uO; float grid = (step(0.985, fract(vUv.x*40.)) + step(0.985, fract(vUv.y*40.))) * smoothstep(0.5,0.2,d) * uO * 0.25; gl_FragColor = vec4(vec3(0.4,0.9,1.0)*(a+ring+grid), a+ring+grid); }',
    }));
    m.rotation.x = -Math.PI / 2; this.laser = m; this.scene.add(m);
  }

  buildDust() {
    const N = 900, p = new Float32Array(N * 3), rnd = mulberry32(9);
    for (let i = 0; i < N; i++) { const r = 3 + rnd() * 9, a = rnd() * 6.28, y = (rnd() - 0.3) * 7; p.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: '#7fd8ff', size: 0.03, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.dust);
  }

  // ---------- étapes de la séquence (pilotées par la timeline GSAP de main.js) ----------
  setLaser(y) { this.u.uLaser.value = y; this.laser.position.y = Math.min(y, 1.4); }
  setLobeGlow(i, v) { this.lobes[i].target = v; }
  setExplode(v) { this.u.uExplode.value = v; }
  setNetworkOpacity(o) {
    this.crystals.forEach((c) => { c.material.opacity = o; c.userData.label.visible = o > 0.5; });
    this.netO = o; this.ui.hidden = o < 0.02; this.ui.style.opacity = o;
  }
  showTags(v) { this.lobes.forEach((l) => { l.tag.visible = v; }); }

  reset() {
    this.setLaser(1.6); this.laser.material.uniforms.uO.value = 0; this.setExplode(0); this.showTags(false);
    this.lobes.forEach((l) => { l.target = 0; l.glow = 0; }); this.setNetworkOpacity(0);
    this.controls.enabled = false; this.controls.autoRotate = true; this.camera.position.set(2.6, 1.0, 3.4); this.controls.target.set(0, 0, 0); this.camera.lookAt(0, 0, 0);
    this.highlight(null);
  }

  // traits entre chaque carte (coin de l'écran) et le centre de son lobe
  drawLines() {
    if (this.ui.hidden) return;
    const panel = document.querySelector('#panel'); const pr = panel && !panel.hidden ? Math.min(480, innerWidth) : 0;
    this.ui.style.right = `${pr}px`;
    const W = innerWidth - pr, v = new THREE.Vector3();
    this.lobes.forEach((l) => {
      // point visible du lobe : le côté le plus proche de la caméra
      const m = l.meshes.reduce((a, b) => (a.geometry.boundingSphere.center.clone().add(a.position).distanceTo(this.camera.position) < b.geometry.boundingSphere.center.clone().add(b.position).distanceTo(this.camera.position) ? a : b));
      v.copy(m.geometry.boundingSphere.center).add(m.position).project(this.camera);
      const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
      const r = l.cardEl.getBoundingClientRect(), left = r.left < W / 2;
      const ax = left ? r.right : r.left, ay = r.top + 22;
      const mx = ax + (left ? 28 : -28);
      l.line.setAttribute('d', `M${ax},${ay} L${mx},${ay} L${x},${y}`); l.dot.setAttribute('cx', x); l.dot.setAttribute('cy', y);
      const op = l.dim ? 0.15 : 1; l.line.style.opacity = op; l.dot.style.opacity = op;
    });
  }

  // ---------- interactions ----------
  lobeAt(p) {
    const v = p.clone().divide(DIM).normalize(), { y, z } = v, sylv = -0.22 + 0.42 * (0.55 - z);
    const i = y < sylv && z > -0.62 && y < 0.25 ? 3 : z < -0.58 ? 2 : z > 0.22 - 0.32 * y ? 0 : 1;
    return this.lobes[i];
  }
  ray(ndc) {
    const r = new THREE.Raycaster(); r.setFromCamera(ndc, this.camera);
    const c = r.intersectObjects(this.crystals, false)[0]; if (c) return c;
    const h = r.intersectObject(this.proxy, false)[0]; if (!h) return null;
    return { object: { userData: { lobe: this.lobeAt(h.point) } } };
  }
  pick(ndc) {
    if (!this.controls.enabled) return;
    const h = this.ray(ndc); if (!h) return;
    if (h.object.userData.project) { const p = h.object.userData.project; this.highlight(p.id); this.onPick({ kind: 'project', id: p.id }); }
    else { const l = h.object.userData.lobe; this.highlight(`g:${l.group}`); this.onPick({ kind: 'group', id: l.group }); }
  }
  hover(ndc) {
    if (!this.controls.enabled) return false;
    const now = performance.now(); if (now - (this.lastHover || 0) < 60) return this.lastHit; this.lastHover = now;
    const h = this.ray(ndc); this.lastHit = !!h; this.hoverLobe = h?.object.userData.lobe || null; this.hoverCrystal = h?.object.userData.project ? h.object : null;
    return !!h;
  }
  // id : un projet, une compétence ou « g:groupe » ; null pour tout réafficher
  highlight(id) {
    this.focusId = id;
    let groupsOn = null, skillsOn = null, projOn = null, oneProject = null;
    if (id?.startsWith('g:')) groupsOn = new Set([id.slice(2)]);
    else if (id) {
      const p = projects.find((x) => x.id === id);
      if (p) { oneProject = p.id; projOn = new Set([p.id]); skillsOn = new Set(p.skills); groupsOn = new Set(p.skills.map((s) => skills.find((k) => k.id === s)?.group)); }
      else { const s = skills.find((k) => k.id === id); if (s) { skillsOn = new Set([s.id]); groupsOn = new Set([s.group]); projOn = new Set(projects.filter((q) => q.skills.includes(s.id)).map((q) => q.id)); } }
    }
    this.lobes.forEach((l) => {
      const on = !groupsOn || groupsOn.has(l.group);
      l.dim = !on; l.lit = !!groupsOn && on;
      l.cardEl.classList.toggle('dim', !on); l.cardEl.classList.toggle('lit', !!groupsOn && on);
      l.cardEl.querySelectorAll('[data-skill]').forEach((b) => b.classList.toggle('on', !!skillsOn && skillsOn.has(b.dataset.skill)));
    });
    this.crystals.forEach((c) => { const on = !projOn || projOn.has(c.userData.project.id); c.userData.on = on; c.userData.el.classList.toggle('dim', !on); });
    this.linkPairs = [];
    if (oneProject) { const c = this.crystals.find((k) => k.userData.project.id === oneProject); this.lobes.filter((l) => l.lit).forEach((l) => l.meshes.forEach((m) => this.linkPairs.push([c, m]))); }
  }

  update(dt) {
    this.t += dt; this.u.uTime.value = this.t;
    const ex = this.u.uExplode.value, k = 1 - Math.exp(-dt * 6);
    this.lobes.forEach((l) => {
      const hov = this.hoverLobe === l && this.controls.enabled;
      const goal = Math.max(l.target, l.lit ? 1 : 0, hov ? 0.75 : 0) * (l.dim ? 0.15 : 1);
      l.glow += (goal - l.glow) * k;
      l.meshes.forEach((m) => {
        m.position.copy(m.userData.dir).multiplyScalar(ex * 0.11);
        const u = m.material.userData.u; u.uGlow.value = l.glow; u.uDim.value += ((l.dim ? 1 : 0) - u.uDim.value) * k;
        m.userData.sparks.material.uniforms.uGlow.value = l.glow;
      });
      l.tag.position.copy(l.center).addScaledVector(l.cardDir, 0.55 + ex * 0.3);
    });
    this.drawLines();
    this.cerebellum.position.set(0, -0.48 - ex * 0.14, -0.88 - ex * 0.12); this.stem.position.set(0, -0.85 - ex * 0.18, -0.42 - ex * 0.06);
    this.crystals.forEach((c, i) => {
      const a = c.userData.a + this.t * 0.25, r = 1.75 + ex * 0.1;
      c.position.set(Math.cos(a) * r, Math.sin(this.t * 1.3 + i) * 0.06 + (i % 2 ? 0.12 : -0.12), Math.sin(a) * r);
      c.rotation.y += dt * 1.2;
      const s = (this.hoverCrystal === c ? 1.35 : 1) * (c.userData.on === false ? 0.7 : 1); c.scale.lerp(new THREE.Vector3(s, s * 1.5, s), 0.15);
      c.material.emissiveIntensity = c.userData.on === false ? 0.15 : 0.9 + 0.3 * Math.sin(this.t * 3 + i);
    });
    if (this.linkPairs.length) {
      const p = [];
      for (const [c, m] of this.linkPairs) { const b = m.geometry.boundingSphere.center.clone().add(m.position); p.push(c.position.x, c.position.y, c.position.z, b.x, b.y, b.z); }
      this.links.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.linkMat.opacity = 0.75;
    } else this.linkMat.opacity = 0;
    this.ring.material.opacity = 0.25 + 0.15 * Math.sin(this.t * 1.5);
    this.core.visible = this.u.uLaser.value < -1.2; this.core.material.color.setHSL(0.95 - ex * 0.42, 0.85, 0.32 + 0.08 * Math.sin(this.t * 2.2));
    this.dust.rotation.y += dt * 0.02;
    if (this.controls.enabled) this.controls.update();
  }
}
