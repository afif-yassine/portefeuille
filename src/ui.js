import { profile, about, groups, skills, projects } from './content.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const group = (id) => groups.find((g) => g.id === id);
export const skillById = (id) => skills.find((s) => s.id === id);
export const projectById = (id) => projects.find((p) => p.id === id);

const panel = $('#panel');
const body = $('#panel-body');
let onClose = null;
const handlers = {};

export function openPanel(html, closeCb = null) {
  body.innerHTML = html;
  panel.hidden = false;
  panel.scrollTop = 0;
  onClose = closeCb;
  body.querySelectorAll('[data-project]').forEach((b) => b.addEventListener('click', () => handlers.project?.(b.dataset.project)));
  body.querySelectorAll('[data-skill]').forEach((b) => b.addEventListener('click', () => handlers.skill?.(b.dataset.skill)));
  body.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => handlers.go?.(b.dataset.go)));
  $('#panel-close').focus({ preventScroll: true });
}
export function closePanel() {
  if (panel.hidden) return;
  panel.hidden = true;
  const cb = onClose; onClose = null; cb?.();
}
export function setPanelHandlers(h) { Object.assign(handlers, h); }
$('#panel-close').addEventListener('click', closePanel);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

const stackChips = (p) => Object.entries(p.stack).map(([k, v]) => `<p class="eyebrow" style="margin:14px 0 6px;color:var(--mute)">${esc(k)}</p><div class="chips">${v.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>`).join('');

export function projectsHTML() {
  return `<p class="eyebrow">Zone · Projets</p><h2 id="panel-title">Ce que j'ai construit</h2>
  <p>Quatre projets, du cabinet médical digital à l'industrialisation DevOps. Ouvre-en un pour voir le contexte, la stack et les défis.</p>
  <div class="cards">${projects.map((p) => `<button class="card-btn" data-project="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.kind)} · ${p.year} — ${esc(p.subtitle)}</span></button>`).join('')}</div>
  <h3>Voir les liens entre projets et compétences</h3><button class="btn small" data-go="mind">Entrer dans le cerveau →</button>`;
}

export function projectHTML(id) {
  const p = projectById(id);
  return `<p class="eyebrow">${esc(p.kind)} · ${p.year}</p><h2 id="panel-title">${esc(p.full)}</h2><p>${esc(p.subtitle)}</p>
  <div class="stats">${p.stats.map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>
  <h3>Contexte</h3><p>${esc(p.context)}</p>
  <h3>Stack technique</h3>${stackChips(p)}
  <h3>Défis relevés</h3><ul>${p.challenges.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
  <h3>Compétences mobilisées</h3><div class="chips">${p.skills.map((s) => `<button class="chip" data-skill="${s}" style="border-color:${group(skillById(s).group).color}66">${esc(skillById(s).name)}</button>`).join('')}</div>`;
}

export function skillHTML(id) {
  const s = skillById(id); const g = group(s.group);
  const used = projects.filter((p) => p.skills.includes(id));
  return `<p class="eyebrow" style="color:${g.color}">${esc(g.name)}</p><h2 id="panel-title">${esc(s.name)}</h2>
  <div class="meter"><i style="width:${s.level}%;background:${g.color}"></i></div><p style="margin:0;font-size:13px;color:var(--mute)">Niveau ${s.level} / 100${s.years ? ` · ${esc(s.years)} de pratique` : ''}${s.count ? ` · ${s.count} projets` : ''}</p>
  ${s.note ? `<h3>En pratique</h3><p>${esc(s.note)}</p>` : ''}
  <h3>Utilisée dans</h3>${used.length ? `<div class="cards">${used.map((p) => `<button class="card-btn" data-project="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.subtitle)}</span></button>`).join('')}</div>` : '<p>Pratiquée au quotidien, en dehors des projets listés.</p>'}`;
}

const LOBE_OF = { back: ['Lobe frontal', 'la logique : architecture, APIs, données'], devops: ['Lobe pariétal', 'la coordination : faire tourner, déployer, automatiser'], front: ['Lobe occipital', 'la vision : ce que l’utilisateur voit'], soft: ['Lobe temporal', 'la communication et la mémoire'] };
export function groupHTML(id) {
  const g = group(id), [lobe, role] = LOBE_OF[id] || ['', ''];
  const list = skills.filter((s) => s.group === id);
  const used = projects.filter((p) => p.skills.some((s) => skillById(s).group === id));
  return `<p class="kicker" style="color:${g.color}">${esc(lobe)}</p><h2 id="panel-title">${esc(g.name)}</h2><p>${esc(role)}.</p>
  <h3>Compétences</h3><div class="cards">${list.map((s) => `<button class="card-btn" data-skill="${s.id}"><b>${esc(s.name)} · ${s.level} %</b><span>${esc(s.years || s.note || '')}</span></button>`).join('')}</div>
  <h3>Projets qui l’utilisent</h3><div class="chips">${used.map((p) => `<button class="chip" data-project="${p.id}">${esc(p.name)}</button>`).join('')}</div>`;
}

export function skillsOverviewHTML() {
  return `<p class="eyebrow">Zone · Compétences</p><h2 id="panel-title">Mon cerveau</h2>
  <p>Chaque lobe de mon cerveau porte un domaine : <b>frontal → Backend</b> (la logique), <b>pariétal → DevOps</b> (la coordination), <b>occipital → Frontend</b> (la vision), <b>temporal → Soft skills</b> (la communication).</p>
  <p>Les cristaux dorés en orbite sont mes projets : clique sur l’un d’eux pour allumer les lobes et compétences qu’il utilise. Fais tourner le cerveau en glissant.</p>
  ${groups.map((g) => `<h3 style="color:${g.color}">${esc(g.name)}</h3><div class="chips">${skills.filter((s) => s.group === g.id).map((s) => `<button class="chip" data-skill="${s.id}">${esc(s.name)}</button>`).join('')}</div>`).join('')}`;
}

export function aboutHTML() {
  return `<p class="eyebrow">Zone · Parcours</p><h2 id="panel-title">Qui je suis</h2>
  <p class="quote">${esc(profile.quote)}</p><p>${esc(profile.pitch)}</p>
  <h3>Ce qui me différencie</h3>${about.differences.map(([t, d]) => `<p><b style="color:#fff">${esc(t)}.</b> ${esc(d)}</p>`).join('')}
  <h3>Parcours</h3><div class="tl">${about.timeline.map(([y, t, d]) => `<div><small>${esc(y)}</small><br><b>${esc(t)}</b><br><span style="color:#c9d8e8">${esc(d)}</span></div>`).join('')}</div>
  <h3>Mes valeurs</h3><ul>${about.values.map(([t, d]) => `<li><b style="color:#fff">${esc(t)}</b> : ${esc(d)}</li>`).join('')}</ul>`;
}

export function contactHTML() {
  return `<p class="eyebrow">Zone · Contact</p><h2 id="panel-title">Travaillons ensemble</h2>
  <p>${esc(profile.looking)}. Je cherche une entreprise exigeante pour une alternance en développement Full-Stack.</p>
  <div class="links">
    <a href="mailto:${esc(profile.email)}">E-mail<span>${esc(profile.email)}</span></a>
    <a href="${esc(profile.linkedin)}" target="_blank" rel="noopener">LinkedIn<span>${esc(profile.linkedin.replace('https://www.', ''))}</span></a>
    <a href="${esc(profile.github)}" target="_blank" rel="noopener">GitHub<span>${esc(profile.github.replace('https://', ''))}</span></a>
  </div>`;
}

export function renderClassic() {
  $('#classic-body').innerHTML = `
  <p class="kicker">${esc(profile.looking)}</p><h1>${esc(profile.name)}</h1><p class="sub">${esc(profile.title)} · ${esc(profile.stack)}</p>
  <p class="quote" style="font-size:20px;color:#fff;border-left:2px solid var(--gold);padding-left:14px">${esc(profile.quote)}</p><p>${esc(profile.pitch)}</p>
  <section><h2>Projets</h2><div class="cgrid">${projects.map((p) => `<div class="cbox"><p class="eyebrow">${esc(p.kind)} · ${p.year}</p><h3>${esc(p.full)}</h3><p>${esc(p.context)}</p><div class="chips">${Object.values(p.stack).flat().map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></div>`).join('')}</div></section>
  <section><h2>Compétences</h2>${groups.map((g) => `<h3 style="color:${g.color}">${esc(g.name)}</h3><div class="chips">${skills.filter((s) => s.group === g.id).map((s) => `<span class="chip">${esc(s.name)} · ${s.level}</span>`).join('')}</div>`).join('')}</section>
  <section><h2>Parcours</h2>${about.timeline.map(([y, t, d]) => `<p><b>${esc(y)} — ${esc(t)}</b><br>${esc(d)}</p>`).join('')}
  <h3>Ce qui me différencie</h3><ul>${about.differences.map(([t, d]) => `<li><b>${esc(t)}</b> : ${esc(d)}</li>`).join('')}</ul></section>
  <section><h2>Contact</h2><div class="links" style="max-width:420px">
    <a href="mailto:${esc(profile.email)}">E-mail<span>${esc(profile.email)}</span></a>
    <a href="${esc(profile.linkedin)}" target="_blank" rel="noopener">LinkedIn<span>${esc(profile.linkedin)}</span></a>
    <a href="${esc(profile.github)}" target="_blank" rel="noopener">GitHub<span>${esc(profile.github)}</span></a></div></section>
  <p style="margin-top:48px;font-size:12px;color:var(--mute)">Intro : Terre et Paris en 3D temps réel, Google Photorealistic 3D Tiles (© Google ; données Airbus, Landsat / Copernicus, Vexcel Imaging) via 3DTilesRendererJS · avatar créé avec MPFB / MakeHuman, animations Mixamo · décor : modèles et textures Poly Haven (CC0).</p>`;
}
