import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import gsap from 'gsap';
import { profile, groups } from './content.js';
import { World, ZONES } from './office.js';
import { Mind } from './mind.js';
import { Earth, HOME } from './earth.js';
import { Desktop } from './desktop.js';
import './desktop.css';
import * as ui from './ui.js';

const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#gate-stack').textContent = profile.stack;

// ---------- rendu ----------
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
const labels = new CSS2DRenderer({ element: $('#labels') });
labels.setSize(innerWidth, innerHeight);

const world = new World(onZone);
const mind = new Mind(renderer, onNodePick);
let earth = new Earth(renderer); // Terre embarquée (sans clé)
// Google Photorealistic 3D Tiles si une clé est fournie et acceptée par Google ; sinon la Terre embarquée
let earthPick = null;
function pickEarth() {
  return earthPick ??= (async () => {
    if (import.meta.env.VITE_GOOGLE_TILES_KEY) {
      try {
        const { GoogleEarth } = await import('./earth-google.js');
        const g = new GoogleEarth(renderer);
        if (await g.ready(8000)) { earth = g; return true; }
        g.stop();
      } catch (e) { console.warn(e); }
      console.warn('Google 3D Tiles refusé (clé, facturation ou région) : Terre embarquée à la place.');
    }
    return earth.ready();
  })();
}
let active = world; // scène affichée
// qualité : on garde les effets lourds pour les machines qui suivent
let aoAllowed = true;
const hiQ = innerWidth > 820 && (navigator.hardwareConcurrency || 4) >= 4 && !/Mobi|Android/i.test(navigator.userAgent);
// cible HDR multi-échantillonnée : l'anti-crénelage survit au post-traitement
const rt = new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: hiQ ? 4 : 2 });
const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(world.scene, world.camera);
// ombres de contact (occlusion ambiante) — seulement au bureau
const ao = new GTAOPass(world.scene, world.camera, innerWidth, innerHeight);
ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
ao.blendIntensity = 0.9; ao.enabled = hiQ;
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.9, 0.55, 0.12);
// étalonnage final : contraste doux, vignettage, grain de pellicule
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.4 }, uGrain: { value: 0.035 }, uSat: { value: 1.06 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uSat; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);                              // saturation
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);              // courbe en S légère
      c *= vec3(0.985, 1.0, 1.03) * (1.0 - 0.0) ;             // ombres un peu froides
      vec2 d = vUv - 0.5; c *= 1.0 - uVig * smoothstep(0.25, 0.85, length(d * vec2(1.15, 1.0)));
      c += (h(vUv * 1000.0 + uTime) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(renderPass); composer.addPass(ao); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade);
// ---------- qualité adaptative : on vise ~50 img/s sur toute machine ----------
// niveaux : [densité de pixels, occlusion ambiante]
const LEVELS = [[Math.min(devicePixelRatio, 1.5), true], [1.15, true], [1.0, false], [0.85, false], [0.72, false], [0.6, false]];
let qLevel = hiQ ? 1 : 3, qAcc = 0, qN = 0, qCool = 0, qUps = 0, qGood = 0;
// chaque scène garde son propre niveau : la Terre est légère, le bureau beaucoup plus lourd
const qScene = new Map();
function setQuality(l) {
  qLevel = Math.max(0, Math.min(LEVELS.length - 1, l)); const [pr, useAO] = LEVELS[qLevel];
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  aoAllowed = useAO; ao.enabled = aoAllowed && active === world;
  // machines modestes : ombres figées (calculées une fois), puis plus de halo au niveau le plus bas
  renderer.shadowMap.autoUpdate = qLevel < 3; renderer.shadowMap.needsUpdate = true;
  bloom.enabled = qLevel < LEVELS.length - 1;
}
function governQuality(rawDt) {
  if (qCool > 0) { qCool -= rawDt; return; }
  qAcc += rawDt; qN++;
  if (qAcc < 1) return;
  const fpsNow = qN / qAcc; qAcc = 0; qN = 0;
  if (fpsNow < 42 && qLevel < LEVELS.length - 1) { setQuality(qLevel + (fpsNow < 28 ? 2 : 1)); qCool = 0.5; qGood = 0; }
  else if (fpsNow > 58 && qLevel > 0 && qUps < 2) { if (++qGood >= 3) { setQuality(qLevel - 1); qUps++; qGood = 0; qCool = 0.5; } }
  else qGood = 0;
  qScene.set(active, qLevel);
}

function show(s) {
  if (active !== s) {
    qScene.set(active, qLevel); qUps = 0; qGood = 0; qAcc = 0; qN = 0; qCool = 0.8;
    const def = s === world ? (hiQ ? 2 : 3) : (hiQ ? 1 : 2);
    active = s; setQuality(qScene.get(s) ?? def);
  }
  active = s; renderPass.scene = s.scene; renderPass.camera = s.camera;
  ao.enabled = hiQ && aoAllowed && s === world; grade.uniforms.uVig.value = s === earth ? 0.28 : 0.4;
  // lumière douce pour les yeux : exposition et halo réduits
  renderer.toneMappingExposure = s === world ? 1.05 : s === earth ? 1.0 : 0.9;
  bloom.strength = s === world ? 0.22 : s === earth ? 0.15 : 0.25; bloom.threshold = s === world ? 0.8 : s === earth ? 0.95 : 0.88; bloom.radius = 0.4;
  $('#minimap').hidden = s !== world || $('#hud').hidden;
  world.scene.traverse((o) => { if (o.isCSS2DObject) o.element.style.display = s === world ? '' : 'none'; });
  mind.scene.traverse((o) => { if (o.isCSS2DObject) o.element.style.display = s === mind ? '' : 'none'; });
}
show(world);
let running = false;
setTimeout(() => setQuality(qLevel));

addEventListener('resize', () => {
  for (const c of [world.camera, mind.camera, earth.camera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); ao.setSize(innerWidth, innerHeight); labels.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  if (!running) return;
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1);
  if (raw < 0.5) governQuality(raw);
  // sur un PC lent, on fait plusieurs petits pas par image : l'avatar garde sa vraie vitesse au lieu de marcher au ralenti
  if (active === world) { let rem = Math.min(raw, 0.2); while (rem > 1e-4) { const d = Math.min(rem, 0.05); world.update(d); rem -= d; } }
  else if (active === earth) earth.update(dt); else mind.update(dt);
  grade.uniforms.uTime.value = (grade.uniforms.uTime.value + 1.7) % 100;
  composer.render(); labels.render(active.scene, active.camera);
});

// ---------- interactions ----------
const ndc = (e) => new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
let down = null;
let last = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; last = { x: e.clientX, y: e.clientY }; if (active === world) canvas.setPointerCapture(e.pointerId); });
// au bureau : glisser = tourner la caméra autour de l'avatar, molette = zoom
canvas.addEventListener('pointermove', (e) => {
  if (!last || active !== world || !world.enabled) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { world.orbitDrag(e.clientX - last.x, e.clientY - last.y); canvas.style.cursor = 'grabbing'; }
  last = { x: e.clientX, y: e.clientY };
});
addEventListener('pointerup', () => { last = null; });
canvas.addEventListener('wheel', (e) => { if (active === world && world.enabled) { e.preventDefault(); world.zoomBy(e.deltaY); } }, { passive: false });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return; // c'était un glisser
  if (active === world) world.click(ndc(e)); else if (active === mind) mind.pick(ndc(e));
});
canvas.addEventListener('pointermove', (e) => { if (active === mind) canvas.style.cursor = mind.hover(ndc(e)) ? 'pointer' : 'grab'; else if (!last) canvas.style.cursor = active === earth ? 'grab' : 'crosshair'; });

ui.setPanelHandlers({
  project: (id) => { ui.openPanel(ui.projectHTML(id)); if (active === mind) mind.highlight(id); },
  skill: (id) => { ui.openPanel(ui.skillHTML(id)); if (active === mind) mind.highlight(id); },
  go: (z) => { if (z === 'mind') { ui.closePanel(); enterMind(); } },
});

function onZone(id) {
  if (id === 'mind') return enterMind();
  if (id === 'pc') return enterPC();
  if (id === 'about') ui.openPanel(ui.aboutHTML());
  if (id === 'contact') ui.openPanel(ui.contactHTML());
}
function onNodePick(n) { ui.openPanel(n.kind === 'project' ? ui.projectHTML(n.id) : n.kind === 'group' ? ui.groupHTML(n.id) : ui.skillHTML(n.id), () => mind.highlight(null)); }

// mini-carte cliquable
$('#minimap').addEventListener('click', (e) => { const cv = e.currentTarget; const r = cv.getBoundingClientRect(); world.goToZone(world.zoneFromMinimap((e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height, cv).id); });
// raccourcis vers les zones
$('#quick').innerHTML = ZONES.map((z) => `<button class="btn ghost small" data-zone="${z.id}"><i style="background:${z.color}"></i>${z.name}</button>`).join('');
$('#quick').addEventListener('click', (e) => { const b = e.target.closest('[data-zone]'); if (b) world.goToZone(b.dataset.zone); });
$('#mind-legend').innerHTML = groups.map((g) => `<span><i style="background:${g.color}"></i>${g.name}</span>`).join('') + '<span><i style="background:#ffc46b;transform:rotate(45deg);border-radius:1px"></i>Projets en orbite · clique un projet ou un lobe</span>';

// ---------- l'ordinateur : la caméra entre dans l'écran, puis le bureau HTML prend le relais ----------
let inPC = false;
const desktop = new Desktop($('#os'), { onExit: () => exitPC(), onMind: () => { exitPC(true); enterMind(); } });
function enterPC() {
  if (inPC || inMind) return; inPC = true; world.enabled = false; ui.closePanel();
  for (const s of ['#tip', '#quick', '#minimap']) $(s).hidden = true;
  const sc = world.activeScreen || world.screens[0], sp = sc.point, cam = world.camera, look = world.camLook.clone();
  const to = sp.clone().addScaledVector(sc.normal, sc.dist);
  gsap.timeline()
    .to(cam.position, { x: to.x, y: to.y, z: to.z, duration: reduced ? 0.2 : 1.3, ease: 'power3.inOut', onUpdate: () => { look.lerp(sp, 0.12); cam.lookAt(look); } })
    .add(() => { world.avatar.visible = false; }, reduced ? 0 : 0.35)
    .add(() => { desktop.show(); }, reduced ? 0.15 : 1.05)
    .add(() => { running = false; }, '+=0.4');
}
function exitPC(instant = false) {
  if (!inPC) return; inPC = false; desktop.hide();
  running = true; clock.getDelta(); world.avatar.visible = true;
  world.keys.clear(); world.target = null;
  const sc = world.activeScreen || world.screens[0];
  if (sc === world.screens[0]) { world.avatar.position.x += 1.7; world.avatar.rotation.y = Math.PI / 2; } else { world.avatar.position.z = Math.min(world.avatar.position.z + 1.2, 12.8); world.avatar.rotation.y = 0; }
  world.insideZone = null; world.camLook.copy(sc.point);
  if (instant) return;
  world.enabled = true; $('#hud').hidden = false; $('#tip').hidden = false; $('#quick').hidden = false; $('#minimap').hidden = false;
}

// ---------- plongée dans le cerveau ----------
let inMind = false;
function enterMind() {
  if (inMind) return; inMind = true; world.enabled = false; ui.closePanel();
  $('#tip').hidden = true; $('#quick').hidden = true;
  const head = world.headWorld();
  const tl = gsap.timeline();
  // la caméra fonce dans la tête de l'avatar
  const cam = world.camera; const look = world.camLook.clone();
  tl.to(cam.position, { x: head.x, y: head.y + 0.05, z: head.z + 0.9, duration: reduced ? 0.3 : 1.6, ease: 'power3.inOut', onUpdate: () => { look.lerp(head, 0.08); cam.lookAt(look); } });
  tl.to('#flash', { opacity: 1, duration: 0.35, ease: 'power2.in' }, '-=0.35');
  tl.add(() => { mind.reset(); show(mind); });
  tl.to('#flash', { opacity: 0, duration: 0.6 });
  const R = reduced ? 0.25 : 1, mc = mind.camera, look0 = () => mc.lookAt(0, 0, 0);
  // 1. le laser balaie la tête de haut en bas et révèle le cerveau
  tl.to(mind.laser.material.uniforms.uO, { value: 1, duration: 0.3 }, '<');
  tl.fromTo({ y: 1.25 }, { y: 1.25 }, { y: -1.35, duration: 2.4 * R, ease: 'power1.inOut', onUpdate() { mind.setLaser(this.targets()[0].y); } }, '<');
  tl.to(mc.position, { x: 3.2, y: 1.2, z: 2.6, duration: 2.6 * R, ease: 'sine.inOut', onUpdate: look0 }, '<');
  tl.to(mind.laser.material.uniforms.uO, { value: 0, duration: 0.4 });
  tl.add(() => mind.setLaser(-5));
  // 2. chaque lobe s'allume : un lobe = un domaine
  tl.add(() => mind.showTags(true));
  mind.lobes.forEach((l, i) => {
    tl.add(() => mind.setLobeGlow(i, 1.2), `+=${0.15 * R}`);
    tl.add(() => mind.setLobeGlow(i, 0.25), `+=${0.55 * R}`);
  });
  tl.to(mc.position, { x: -2.8, y: 1.4, z: 3.0, duration: 2.6 * R, ease: 'sine.inOut', onUpdate: look0 }, '<-1.6');
  // 3. le cerveau s'ouvre : les lobes s'écartent, les projets apparaissent au centre
  tl.add(() => mind.showTags(false), `+=${0.3 * R}`);
  const ex = { v: 0 };
  tl.to(ex, { v: 1, duration: 1.8 * R, ease: 'power3.inOut', onUpdate: () => mind.setExplode(ex.v) });
  tl.to(mc.position, { x: 3.9, y: 2.0, z: 5.3, duration: 2.0 * R, ease: 'power2.inOut', onUpdate: look0 }, '<');
  const o = { v: 0 };
  tl.to(o, { v: 1, duration: 0.9, onUpdate: () => mind.setNetworkOpacity(o.v) }, '-=0.8');
  tl.add(() => { mind.lobes.forEach((l, i) => mind.setLobeGlow(i, 0.3)); mind.controls.enabled = true; $('#back-world').hidden = false; $('#mind-legend').hidden = false; });
}
function leaveMind() {
  ui.closePanel(); mind.setNetworkOpacity(0); $('#back-world').hidden = true; $('#mind-legend').hidden = true;
  gsap.timeline()
    .to('#flash', { opacity: 1, duration: 0.3 })
    .add(() => { show(world); world.camera.position.copy(world.avatar.position).add(world.camOffset); world.avatar.position.z += 1.6; world.insideZone = 'mind'; inMind = false; world.enabled = true; $('#tip').hidden = false; $('#quick').hidden = false; })
    .to('#flash', { opacity: 0, duration: 0.6 });
}
$('#back-world').addEventListener('click', leaveMind);

// ---------- vue classique ----------
ui.renderClassic();
const openClassic = () => { $('#classic').hidden = false; $('#classic').scrollTop = 0; };
$('#open-classic').addEventListener('click', openClassic);
$('#classic-btn').addEventListener('click', openClassic);
$('#classic-close').addEventListener('click', () => { $('#classic').hidden = true; });

// ---------- chargement ----------
const enterBtn = $('#enter');
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const loaded = document.fonts.ready.then(() => Promise.all([document.fonts.load('700 40px "Space Grotesk Variable"'), document.fonts.load('500 20px "JetBrains Mono Variable"')])).then(() => world.load(renderer, (p) => ($('#load-bar').style.width = `${Math.round(p * 100)}%`)));
loaded.then(() => {
  pickEarth(); // la Terre commence à se charger pendant l'écran d'accueil
  $('#load-bar').style.width = '100%'; enterBtn.disabled = false; enterBtn.querySelector('.btn-label').textContent = 'Entrer';
});
enterBtn.addEventListener('click', () => { $('#gate').hidden = true; playIntro(); });
$('#replay').addEventListener('click', () => { ui.closePanel(); if (inMind) leaveMind(); playIntro(); });

// ---------- intro : Terre 3D → descente sur Paris (temps réel) → scan → téléportation ----------
const v2 = $('#v2'), cap = $('#caption');
let introTl = null, autoTimer = null, creditsTimer = null, introStep = 0;
function caption(text) { cap.classList.remove('on'); setTimeout(() => { cap.textContent = text; if (text) cap.classList.add('on'); }, 250); }
// relance automatique si le visiteur ne touche à rien (les recruteurs pressés avancent quand même)
function idleAdvance(ms, fn) {
  clearInterval(autoTimer); earth.touched = performance.now();
  autoTimer = setInterval(() => { if (performance.now() - earth.touched > ms) { clearInterval(autoTimer); fn(); } }, 400);
}
async function playIntro() {
  const step = ++introStep;
  world.enabled = false; introTl?.kill(); clearInterval(autoTimer);
  $('#hud').hidden = true; $('#tip').hidden = true; $('#quick').hidden = true; $('#minimap').hidden = true;
  $('#intro').hidden = false; $('#scanhud').hidden = true; $('#to-scan').hidden = true; $('#to-home').hidden = true; $('#earth-ui').hidden = true;
  v2.pause(); v2.currentTime = 0; v2.style.opacity = 0;
  $('#scan-lines').innerHTML = ''; $('#scan-progress').style.width = '0';
  gsap.set('#flash', { opacity: 1 });
  const ok = await pickEarth();
  if (step !== introStep) return;
  if (!ok) { gsap.to('#flash', { opacity: 0, duration: 0.6 }); return startScan(); } // pas de clé ou pas de réseau : directement le scan
  running = true; clock.getDelta(); show(earth); earth.startGlobe();
  gsap.to('#flash', { opacity: 0, duration: 1.4, ease: 'power2.out' });
  $('#earth-ui').hidden = false; $('#credits').hidden = false;
  clearInterval(creditsTimer); creditsTimer = setInterval(() => { $('#credits-text').textContent = earth.attributions(); }, 1000);
  caption("Quelque part dans l'univers… la Terre");
  idleAdvance(5000, land);
}
function land() {
  if (earth.phase !== 'globe') return;
  clearInterval(autoTimer); $('#earth-ui').hidden = true; caption('Europe · France');
  earth.fly(reduced ? 3 : 9, () => {
    caption(`${profile.city.name} · ${profile.city.country}`);
    $('#to-home').hidden = false;
    idleAdvance(4000, goHome);
  });
  introTl = gsap.timeline().add(() => caption(`${profile.city.name} · ${profile.city.country}`), reduced ? 2 : 7.5);
}
$('#land').addEventListener('click', land);
$('#to-scan').addEventListener('click', () => startScan());
// deuxième étape : de la tour Eiffel jusqu'à chez moi (Paris 20e)
function goHome() {
  if (earth.phase !== 'paris' || $('#to-home').hidden) return;
  clearInterval(autoTimer); $('#to-home').hidden = true; caption('Direction l’est de Paris…');
  earth.flyHome(reduced ? 3 : 6.5, () => {
    caption(`${HOME.label} · chez moi`);
    $('#to-scan').hidden = false;
    idleAdvance(5000, startScan);
  });
}
$('#to-home').addEventListener('click', goHome);
function startScan() {
  if ($('#intro').hidden || !$('#scanhud').hidden) return;
  clearInterval(autoTimer); $('#to-scan').hidden = true; $('#to-home').hidden = true; $('#earth-ui').hidden = true; caption('');
  v2.currentTime = 0; v2.play().catch(() => finishIntro()); v2.style.opacity = 1;
  $('#scanhud').hidden = false;
  setTimeout(() => { if (!v2.paused) { earth.stop(); running = false; $('#credits').hidden = true; } }, 1000);
  const lines = ['Sujet détecté', 'Cartographie du visage…', 'Analyse des compétences…', `<span class="ok">Identité confirmée : ${profile.name}</span>`, `<span class="ok">${profile.title}</span>`];
  introTl?.kill(); introTl = gsap.timeline();
  lines.forEach((l, i) => introTl.add(() => { $('#scan-lines').insertAdjacentHTML('beforeend', `<div>${l}</div>`); }, 0.6 + i * 0.95));
  gsap.fromTo('#scan-progress', { width: '0%' }, { width: '100%', duration: 5.2, ease: 'none' });
  v2.onended = finishIntro;
}
$('#skip').addEventListener('click', finishIntro);
function finishIntro() {
  if ($('#intro').hidden) return;
  introStep++; v2.onended = null; introTl?.kill(); clearInterval(autoTimer); clearInterval(creditsTimer); caption('');
  gsap.timeline()
    .to('#flash', { opacity: 1, duration: 0.45, ease: 'power2.in' })
    .add(() => {
      v2.pause(); earth.stop(); $('#intro').hidden = true; $('#credits').hidden = true;
      running = true; clock.getDelta(); show(world);
      world.avatar.position.set(0, 0, 9); world.avatar.rotation.y = Math.PI; world.target = null; world.insideZone = null;
      world.camera.position.set(0, 2.2, 12.5); world.camLook.set(0, 1.3, 7.8);
      world.materialize(reduced ? 0.2 : 2.4);
      $('#hud').hidden = false; $('#minimap').hidden = false;
    })
    .to('#flash', { opacity: 0, duration: 1.2, ease: 'power2.out' })
    .add(() => { world.enabled = true; $('#tip').hidden = false; $('#quick').hidden = false; }, '+=0.8');
}

// accès direct : /#monde saute l'intro (pratique pour tester et pour les recruteurs pressés)
if (location.hash === '#monde') loaded.then(() => { $('#gate').hidden = true; $('#intro').hidden = false; finishIntro(); });
if (location.hash === '#pc') loaded.then(() => { $('#gate').hidden = true; $('#intro').hidden = false; finishIntro(); setTimeout(() => world.goToZone('pc'), 4500); });
if (location.hash === '#terre') loaded.then(() => { $('#gate').hidden = true; playIntro(); });
if (import.meta.env.DEV) window.__app = { world, mind, earth, desktop, THREE, land, goHome, ao, grade, bloom, setQuality, q: () => qLevel };
