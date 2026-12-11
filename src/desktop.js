// « YassineOS » : un bureau façon Windows qui s'ouvre quand on s'assoit devant l'ordinateur du bureau 3D.
// Fenêtres déplaçables, explorateur de projets, documents, terminal, calculatrice, compétences, contact.
import { profile, about, groups, skills, projects } from './content.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const skill = (id) => skills.find((s) => s.id === id);
const group = (id) => groups.find((g) => g.id === id);
const usedIn = (sid) => projects.filter((p) => p.skills.includes(sid));

// ---------- icônes (SVG maison) ----------
const ICON = {
  folder: (c = '#ffc46b') => `<svg viewBox="0 0 48 48"><path d="M4 12a4 4 0 0 1 4-4h11l4 4h17a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="${c}" opacity=".55"/><path d="M4 18h40v18a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="${c}"/></svg>`,
  skills: () => '<svg viewBox="0 0 48 48"><rect x="5" y="6" width="38" height="36" rx="6" fill="#0e2a3a"/><rect x="11" y="26" width="5" height="10" rx="1" fill="#38bdf8"/><rect x="19" y="18" width="5" height="18" rx="1" fill="#a78bfa"/><rect x="27" y="22" width="5" height="14" rx="1" fill="#34d399"/><rect x="35" y="13" width="5" height="23" rx="1" fill="#fbbf24"/></svg>',
  docs: () => '<svg viewBox="0 0 48 48"><path d="M12 4h17l9 9v29a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#e9f2ff"/><path d="M29 4v9h9" fill="#b8c9dc"/><path d="M16 22h16M16 28h16M16 34h10" stroke="#5c6b80" stroke-width="2.5" stroke-linecap="round"/></svg>',
  text: () => '<svg viewBox="0 0 48 48"><path d="M12 4h17l9 9v29a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#dfe8f3"/><path d="M29 4v9h9" fill="#a9b8c9"/><path d="M16 21h16M16 27h16M16 33h12" stroke="#7b8ba0" stroke-width="2" stroke-linecap="round"/></svg>',
  md: () => '<svg viewBox="0 0 48 48"><path d="M12 4h17l9 9v29a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#fff4dc"/><path d="M29 4v9h9" fill="#e5c98f"/><text x="24" y="35" font-size="11" font-weight="700" text-anchor="middle" fill="#b7791f" font-family="monospace">MD</text></svg>',
  json: () => '<svg viewBox="0 0 48 48"><path d="M12 4h17l9 9v29a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#e6f7ff"/><path d="M29 4v9h9" fill="#9fd4ef"/><text x="24" y="35" font-size="10" font-weight="700" text-anchor="middle" fill="#0b78a8" font-family="monospace">{ }</text></svg>',
  link: () => '<svg viewBox="0 0 48 48"><rect x="6" y="6" width="36" height="36" rx="9" fill="#1b2230"/><path d="M24 12a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm-3.5 19.5v-3.2c-3.3.7-4-1.5-4-1.5-.5-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.4-1.3-5.4-5.8 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11 11 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.5-2.8 5.5-5.4 5.8.4.4.8 1.1.8 2.2v3.3" fill="#fff"/></svg>',
  terminal: () => '<svg viewBox="0 0 48 48"><rect x="4" y="8" width="40" height="32" rx="5" fill="#0b0f16" stroke="#3a4658" stroke-width="2"/><path d="M12 19l6 5-6 5" stroke="#9fe870" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 30h12" stroke="#9fe870" stroke-width="3" stroke-linecap="round"/></svg>',
  calc: () => '<svg viewBox="0 0 48 48"><rect x="9" y="4" width="30" height="40" rx="5" fill="#2b2f45"/><rect x="13" y="8" width="22" height="9" rx="2" fill="#b79bff"/><g fill="#dfe3ff">' + [0, 1, 2].map((r) => [0, 1, 2].map((k) => `<rect x="${13 + k * 8}" y="${21 + r * 7.5}" width="6" height="5.5" rx="1.2"/>`).join('')).join('') + '</g></svg>',
  mail: () => '<svg viewBox="0 0 48 48"><rect x="4" y="10" width="40" height="28" rx="5" fill="#34d399"/><path d="M6 13l18 13 18-13" stroke="#0c3b2c" stroke-width="3" fill="none" stroke-linejoin="round"/></svg>',
  trash: () => '<svg viewBox="0 0 48 48"><path d="M14 14h20l-2 28H16z" fill="#a9b6c7" opacity=".9"/><rect x="10" y="9" width="28" height="5" rx="2" fill="#cfd8e3"/><rect x="20" y="5" width="8" height="5" rx="1.5" fill="#cfd8e3"/><path d="M20 20v16M24 20v16M28 20v16" stroke="#6d7b8d" stroke-width="2"/></svg>',
  user: () => '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#16324a"/><circle cx="24" cy="19" r="7" fill="#5ce1ff"/><path d="M11 37c2.5-6 7.5-9 13-9s10.5 3 13 9" fill="#5ce1ff"/></svg>',
  pc: () => '<svg viewBox="0 0 48 48"><rect x="4" y="7" width="40" height="27" rx="3" fill="#13324d" stroke="#5ce1ff" stroke-width="2"/><path d="M18 41h12M24 34v7" stroke="#5ce1ff" stroke-width="3" stroke-linecap="round"/></svg>',
  power: () => '<svg viewBox="0 0 24 24"><path d="M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
};
const logo = '<span class="os-logo">Y</span>';

// ---------- système de fichiers virtuel ----------
const projFiles = (p) => [
  { name: 'README.md', icon: 'md', open: ['readme', p.id] },
  { name: 'stack.json', icon: 'json', open: ['note', `stack-${p.id}`] },
  { name: 'défis-techniques.txt', icon: 'text', open: ['note', `defis-${p.id}`] },
  { name: 'compétences-utilisées.lnk', icon: 'skills', open: ['skills', p.skills[0]] },
  { name: 'Code source (GitHub).url', icon: 'link', url: profile.github },
];
const DOCS = {
  'apropos': { name: 'À propos de moi.txt', text: () => `${profile.name} — ${profile.title}\n${profile.looking}\n\n« ${profile.quote} »\n\n${profile.pitch}\n\nCe qui me différencie\n${about.differences.map(([t, d]) => `• ${t} — ${d}`).join('\n')}` },
  'parcours': { name: 'Parcours.txt', text: () => about.timeline.map(([y, t, d]) => `${y}\n  ${t}\n  ${d}`).join('\n\n') },
  'valeurs': { name: 'Mes valeurs.txt', text: () => about.values.map(([t, d]) => `• ${t} : ${d}`).join('\n') },
  'lettre': { name: 'Proposition (lettre).txt', text: () => `Madame, Monsieur,\n\n${profile.pitch}\n\nStack : ${profile.stack}\nContact : ${profile.email}\n\n${profile.name}` },
  'corbeille': { name: 'Corbeille', text: () => 'La corbeille est vide.\n\n(J’y ai jeté le code spaghetti, les « ça marche chez moi » et les commits « fix final v2 ».)' },
};
projects.forEach((p) => {
  DOCS[`stack-${p.id}`] = { name: `${p.name} / stack.json`, mono: true, text: () => JSON.stringify({ projet: p.full, annee: p.year, type: p.kind, stack: p.stack }, null, 2) };
  DOCS[`defis-${p.id}`] = { name: `${p.name} / défis-techniques.txt`, text: () => `${p.full}\n\nContexte\n${p.context}\n\nDéfis techniques\n${p.challenges.map((c) => `• ${c}`).join('\n')}` };
});
const FOLDERS = {
  bureau: { name: 'Bureau', items: () => DESK.filter((d) => d.app !== 'explorer' || d.arg !== 'bureau') },
  projets: { name: 'Projets', items: () => projects.map((p) => ({ name: p.name, sub: `${p.kind} · ${p.year}`, icon: 'folder', open: ['explorer', `p:${p.id}`] })) },
  documents: { name: 'Documents', items: () => ['apropos', 'parcours', 'valeurs', 'lettre'].map((k) => ({ name: DOCS[k].name, icon: 'text', open: ['note', k] })) },
  competences: { name: 'Compétences', items: () => groups.map((g) => ({ name: g.name, sub: `${skills.filter((s) => s.group === g.id).length} compétences`, icon: 'skills', open: ['skills', `g:${g.id}`] })) },
};
const DESK = [
  { name: 'Mes projets', icon: 'folder', app: 'projets' },
  { name: 'Explorateur', icon: 'pc', app: 'explorer', arg: 'projets' },
  { name: 'Compétences', icon: 'skills', app: 'skills' },
  { name: 'Documents', icon: 'docs', app: 'explorer', arg: 'documents' },
  { name: 'Terminal', icon: 'terminal', app: 'terminal' },
  { name: 'Calculatrice', icon: 'calc', app: 'calc' },
  { name: 'Contact', icon: 'mail', app: 'contact' },
  { name: 'À propos de moi.txt', icon: 'text', app: 'note', arg: 'apropos' },
  { name: 'Corbeille', icon: 'trash', app: 'note', arg: 'corbeille' },
].map((d) => ({ ...d, open: [d.app, d.arg] }));

export class Desktop {
  constructor(root, { onExit, onMind } = {}) {
    this.root = root; this.onExit = onExit; this.onMind = onMind;
    this.wins = []; this.z = 10; this.seq = 0;
    root.innerHTML = `
      <div class="os-boot">${logo}<p>Bonjour 👋 Session de ${esc(profile.name)}</p><i></i></div>
      <div class="os-desk" role="list"></div>
      <div class="os-wins"></div>
      <div class="os-toast" hidden></div>
      <div class="os-start" hidden>
        <div class="os-start-user">${ICON.user()}<div><b>${esc(profile.name)}</b><span>${esc(profile.title)} · ${esc(profile.looking)}</span></div></div>
        <p class="os-start-h">Épinglé</p>
        <div class="os-start-grid"></div>
        <p class="os-start-h">Recommandé</p>
        <div class="os-start-rec"></div>
        <div class="os-start-foot"><button class="os-power" data-act="exit">${ICON.power()}<span>Quitter l’ordinateur</span></button></div>
      </div>
      <footer class="os-bar">
        <div class="os-bar-mid"><button class="os-startbtn" aria-label="Démarrer">${logo}</button><div class="os-tasks"></div></div>
        <div class="os-tray"><button class="os-exit" data-act="exit" title="Retour au bureau 3D">${ICON.power()}<span>Quitter</span></button><div class="os-clock"><b></b><span></span></div></div>
      </footer>`;
    const q = (s) => root.querySelector(s);
    this.$desk = q('.os-desk'); this.$wins = q('.os-wins'); this.$tasks = q('.os-tasks'); this.$start = q('.os-start'); this.$toast = q('.os-toast');
    this.$desk.innerHTML = DESK.map((d, i) => `<button class="os-icon" role="listitem" data-i="${i}">${ICON[d.icon]()}<span>${esc(d.name)}</span></button>`).join('');
    const pins = [['Mes projets', 'folder', 'projets'], ['Explorateur', 'pc', 'explorer', 'projets'], ['Compétences', 'skills', 'skills'], ['Terminal', 'terminal', 'terminal'], ['Calculatrice', 'calc', 'calc'], ['Contact', 'mail', 'contact'], ['Documents', 'docs', 'explorer', 'documents'], ['Bloc-notes', 'text', 'note', 'apropos'], ['Corbeille', 'trash', 'note', 'corbeille']];
    q('.os-start-grid').innerHTML = pins.map(([n, ic, a, g]) => `<button data-app="${a}" data-arg="${g || ''}">${ICON[ic]()}<span>${n}</span></button>`).join('');
    q('.os-start-rec').innerHTML = projects.map((p) => `<button data-app="projets" data-arg="${p.id}">${ICON.md()}<span><b>${esc(p.name)} — README.md</b><small>${esc(p.kind)} · ${p.year}</small></span></button>`).join('');
    // icônes : double-clic à la souris, simple appui au doigt
    this.$desk.addEventListener('dblclick', (e) => { const b = e.target.closest('.os-icon'); if (b) { b.classList.remove('hint'); this.openItem(DESK[b.dataset.i]); } });
    this.$desk.addEventListener('pointerup', (e) => { const b = e.target.closest('.os-icon'); if (b && e.pointerType !== 'mouse') this.openItem(DESK[b.dataset.i]); });
    this.$desk.addEventListener('click', (e) => { this.$desk.querySelectorAll('.os-icon.sel').forEach((x) => x.classList.remove('sel')); e.target.closest('.os-icon')?.classList.add('sel'); });
    this.$desk.addEventListener('keydown', (e) => { const b = e.target.closest('.os-icon'); if (b && e.key === 'Enter') this.openItem(DESK[b.dataset.i]); });
    q('.os-startbtn').addEventListener('click', (e) => { e.stopPropagation(); this.toggleStart(); });
    this.$start.addEventListener('click', (e) => { const b = e.target.closest('[data-app]'); if (b) { this.open(b.dataset.app, b.dataset.arg || undefined); this.toggleStart(false); } });
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="exit"]')) return this.onExit?.();
      if (!e.target.closest('.os-start') && !e.target.closest('.os-startbtn')) this.toggleStart(false);
    });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.toggleStart(false); e.stopPropagation(); });
    root.addEventListener('keyup', (e) => e.stopPropagation());
    this.tickClock(); setInterval(() => this.tickClock(), 15000);
  }

  // ---------- cycle de vie ----------
  show() {
    this.root.hidden = false; this.root.classList.remove('off');
    // d'abord le bureau (fond d'écran + icônes) ; les projets s'ouvrent depuis le dossier « Mes projets »
    const icon = this.$desk.querySelector('.os-icon'); icon.classList.add('hint'); icon.focus({ preventScroll: true });
    if (!this.booted) { this.booted = true; this.toast('Bienvenue sur mon PC 👋 Double-clique sur le dossier « Mes projets » pour les découvrir. Il y a aussi un terminal, une calculatrice et mes documents.'); }
  }
  hide() { this.toggleStart(false); this.root.classList.add('off'); setTimeout(() => { this.root.hidden = true; }, 350); }
  tickClock() {
    const d = new Date(); const b = this.root.querySelector('.os-clock b'), s = this.root.querySelector('.os-clock span');
    b.textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); s.textContent = d.toLocaleDateString('fr-FR');
  }
  toggleStart(v = this.$start.hidden) { this.$start.hidden = !v; }
  toast(t) { this.$toast.textContent = t; this.$toast.hidden = false; clearTimeout(this.toastT); this.toastT = setTimeout(() => (this.$toast.hidden = true), 6500); }

  openItem(it) {
    if (it.url) return window.open(it.url, '_blank', 'noopener');
    const [app, arg] = it.open; this.open(app, arg);
  }

  // ---------- fenêtres ----------
  open(app, arg) {
    const key = `${app}:${arg ?? ''}`;
    const same = this.wins.find((w) => w.key === key && app !== 'terminal');
    if (same) { this.restore(same); return same; }
    // un seul explorateur : il navigue au lieu d'ouvrir une nouvelle fenêtre
    if (app === 'explorer') { const ex = this.wins.find((w) => w.app === 'explorer'); if (ex) { this.navigate(ex, arg); this.restore(ex); return ex; } }
    if (app === 'projets') { const pv = this.wins.find((w) => w.app === 'projets'); if (pv) { if (arg) this.renderShowcase(pv, arg); this.restore(pv); return pv; } }
    if (app === 'skills') { const sk = this.wins.find((w) => w.app === 'skills'); if (sk) { this.renderSkills(sk, arg); this.restore(sk); return sk; } }
    const spec = {
      projets: { w: 1180, h: 720, icon: 'folder', max: true }, explorer: { w: 860, h: 540, icon: 'folder' }, readme: { w: 760, h: 620, icon: 'md' }, note: { w: 640, h: 480, icon: 'text' },
      terminal: { w: 720, h: 440, icon: 'terminal' }, calc: { w: 320, h: 500, icon: 'calc', fixed: true }, skills: { w: 840, h: 560, icon: 'skills' }, contact: { w: 520, h: 440, icon: 'mail' },
    }[app];
    const n = this.seq++ % 6, small = innerWidth < 760;
    const el = document.createElement('section'); el.className = `os-win app-${app}`; el.setAttribute('role', 'dialog');
    el.innerHTML = `<header class="os-title"><span class="os-ti">${ICON[spec.icon]()}</span><b></b><div class="os-ctl"><button data-c="min" aria-label="Réduire">—</button>${spec.fixed ? '' : '<button data-c="max" aria-label="Agrandir">▢</button>'}<button data-c="close" class="x" aria-label="Fermer">✕</button></div></header><div class="os-body"></div>`;
    const w = Math.min(spec.w, innerWidth - 40), h = Math.min(spec.h, innerHeight - 110);
    Object.assign(el.style, { width: `${w}px`, height: `${h}px`, left: `${Math.max(10, (innerWidth - w) / 2 - 120 + n * 34)}px`, top: `${Math.max(10, (innerHeight - 48 - h) / 2 - 60 + n * 30)}px` });
    this.$wins.appendChild(el);
    const win = { el, app, key, body: el.querySelector('.os-body'), titleEl: el.querySelector('.os-title b'), icon: spec.icon };
    this.wins.push(win);
    if (small || spec.max) el.classList.add('max');
    const task = document.createElement('button'); task.className = 'os-task'; task.innerHTML = ICON[spec.icon](); task.title = ''; this.$tasks.appendChild(task); win.task = task;
    task.addEventListener('click', () => { if (win.el.classList.contains('min') || this.top !== win) this.restore(win); else this.minimize(win); });
    el.addEventListener('pointerdown', () => this.focus(win));
    el.querySelector('.os-ctl').addEventListener('click', (e) => { const c = e.target.closest('button')?.dataset.c; if (c === 'close') this.close(win); if (c === 'min') this.minimize(win); if (c === 'max') el.classList.toggle('max'); });
    this.drag(win, el.querySelector('.os-title'));
    el.querySelector('.os-title').addEventListener('dblclick', (e) => { if (!spec.fixed && !e.target.closest('.os-ctl')) el.classList.toggle('max'); });
    ({ projets: () => this.renderShowcase(win, arg), explorer: () => this.navigate(win, arg || 'projets'), readme: () => this.renderReadme(win, arg), note: () => this.renderNote(win, arg), terminal: () => this.renderTerminal(win), calc: () => this.renderCalc(win), skills: () => this.renderSkills(win, arg), contact: () => this.renderContact(win) })[app]();
    this.focus(win);
    return win;
  }
  setTitle(win, t) { win.titleEl.textContent = t; win.task.title = t; win.task.setAttribute('aria-label', t); }
  focus(win) { this.top = win; win.el.style.zIndex = ++this.z; this.wins.forEach((w) => { w.el.classList.toggle('active', w === win); w.task.classList.toggle('on', w === win); }); }
  restore(win) { win.el.classList.remove('min'); this.focus(win); }
  minimize(win) { win.el.classList.add('min'); win.task.classList.remove('on'); this.top = null; }
  close(win) { win.onClose?.(); win.el.classList.add('closing'); win.task.remove(); this.wins = this.wins.filter((w) => w !== win); setTimeout(() => win.el.remove(), 160); }
  drag(win, bar) {
    let o = null;
    bar.addEventListener('pointerdown', (e) => { if (e.target.closest('.os-ctl') || win.el.classList.contains('max')) return; o = { x: e.clientX - win.el.offsetLeft, y: e.clientY - win.el.offsetTop }; bar.setPointerCapture(e.pointerId); });
    bar.addEventListener('pointermove', (e) => { if (!o) return; win.el.style.left = `${Math.min(innerWidth - 80, Math.max(-win.el.offsetWidth + 120, e.clientX - o.x))}px`; win.el.style.top = `${Math.min(innerHeight - 90, Math.max(0, e.clientY - o.y))}px`; });
    bar.addEventListener('pointerup', () => { o = null; });
  }

  // ---------- explorateur ----------
  navigate(win, where) {
    win.where = where;
    const isProj = where.startsWith('p:'), p = isProj && projects.find((x) => x.id === where.slice(2));
    const folder = isProj ? { name: p.name, items: () => projFiles(p) } : FOLDERS[where] || FOLDERS.projets;
    const crumbs = isProj ? [['projets', 'Projets'], [where, p.name]] : [[where, folder.name]];
    this.setTitle(win, `${folder.name} — Explorateur`);
    const side = [['bureau', 'Bureau', 'pc'], ['projets', 'Projets', 'folder'], ['documents', 'Documents', 'docs'], ['competences', 'Compétences', 'skills']];
    const items = folder.items();
    win.body.innerHTML = `
      <div class="ex-bar"><button class="ex-up" ${isProj ? '' : 'disabled'} aria-label="Dossier parent">↑</button><div class="ex-path">${ICON.pc()}<span>Ce PC</span>${crumbs.map(([k, n]) => `<i>›</i><button data-go="${k}">${esc(n)}</button>`).join('')}</div><div class="ex-search">🔍 Rechercher dans ${esc(folder.name)}</div></div>
      <div class="ex-main">
        <nav class="ex-side">${side.map(([k, n, ic]) => `<button data-go="${k}" class="${(isProj ? 'projets' : where) === k ? 'on' : ''}">${ICON[ic]()}<span>${n}</span></button>`).join('')}
          <p>Projets</p>${projects.map((x) => `<button data-go="p:${x.id}" class="${where === `p:${x.id}` ? 'on' : ''}">${ICON.folder()}<span>${esc(x.name)}</span></button>`).join('')}</nav>
        <div class="ex-view">
          ${isProj ? `<div class="ex-head"><div><b>${esc(p.full)}</b><span>${esc(p.subtitle)}</span></div><button class="os-btn" data-readme="${p.id}">Ouvrir le README</button></div>` : ''}
          <div class="ex-grid">${items.map((it, i) => `<button class="ex-item" data-i="${i}">${ICON[it.icon]()}<span>${esc(it.name)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('')}</div>
        </div>
      </div>
      <div class="ex-status">${items.length} élément(s)${isProj ? ` · ${p.stats.map(([v, l]) => `${l} : ${v}`).join(' · ')}` : ''}</div>`;
    win.body.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => this.navigate(win, b.dataset.go)));
    win.body.querySelector('.ex-up').addEventListener('click', () => this.navigate(win, 'projets'));
    win.body.querySelector('[data-readme]')?.addEventListener('click', (e) => this.open('readme', e.currentTarget.dataset.readme));
    const grid = win.body.querySelector('.ex-grid');
    const act = (b) => { const it = items[b.dataset.i]; if (it.open?.[0] === 'explorer') this.navigate(win, it.open[1]); else this.openItem(it); };
    grid.addEventListener('dblclick', (e) => { const b = e.target.closest('.ex-item'); if (b) act(b); });
    grid.addEventListener('pointerup', (e) => { const b = e.target.closest('.ex-item'); if (b && e.pointerType !== 'mouse') act(b); });
    grid.addEventListener('keydown', (e) => { const b = e.target.closest('.ex-item'); if (b && e.key === 'Enter') act(b); });
    grid.addEventListener('click', (e) => { grid.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); e.target.closest('.ex-item')?.classList.add('sel'); });
  }

  // ---------- README d'un projet (rendu comme sur GitHub) ----------
  readmeHTML(p) {
    return `<article class="md">
      <p class="md-kind">${esc(p.kind)} · ${p.year}</p>
      <h1>${esc(p.full)}</h1>
      <p class="md-sub">${esc(p.subtitle)}</p>
      <div class="md-stats">${p.stats.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>
      <h2>Contexte</h2><p>${esc(p.context)}</p>
      <h2>Stack technique</h2>
      <div class="md-stack">${Object.entries(p.stack).map(([k, v]) => `<div><span>${esc(k)}</span><p>${v.map((t) => `<code>${esc(t)}</code>`).join('')}</p></div>`).join('')}</div>
      <h2>Défis techniques</h2><ul>${p.challenges.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <h2>Compétences mobilisées</h2>
      <p class="md-chips">${p.skills.map((s) => { const k = skill(s); return k ? `<button data-skill="${s}" style="--c:${group(k.group).color}">${esc(k.name)}</button>` : ''; }).join('')}</p>
      <div class="md-actions"><a class="os-btn" href="${esc(profile.github)}" target="_blank" rel="noopener">${ICON.link()} Voir mon GitHub</a><button class="os-btn ghost" data-files="${p.id}">${ICON.folder()} Fichiers du projet</button><button class="os-btn ghost" data-term="${p.id}">${ICON.terminal()} Terminal</button><button class="os-btn ghost" data-mind>Voir dans mon cerveau 3D</button></div>
    </article>`;
  }
  bindReadme(root) {
    root.querySelectorAll('[data-skill]').forEach((b) => b.addEventListener('click', () => this.open('skills', b.dataset.skill)));
    root.querySelector('[data-mind]')?.addEventListener('click', () => this.onMind?.());
    root.querySelector('[data-files]')?.addEventListener('click', (e) => this.open('explorer', `p:${e.currentTarget.dataset.files}`));
    root.querySelector('[data-term]')?.addEventListener('click', (e) => { const t = this.open('terminal'); t.run?.(`cat projets/${e.currentTarget.dataset.term}/README.md`); });
  }
  renderReadme(win, id) {
    const p = projects.find((x) => x.id === id) || projects[0];
    this.setTitle(win, `${p.name} — README.md`);
    win.body.innerHTML = this.readmeHTML(p); this.bindReadme(win.body);
  }

  // ---------- vitrine : tous les projets, directement ----------
  renderShowcase(win, id) {
    const p = projects.find((x) => x.id === id) || projects.find((x) => x.id === win.sel) || projects[0]; win.sel = p.id;
    this.setTitle(win, `Mes projets — ${p.name}`);
    if (!win.body.querySelector('.pv')) {
      win.body.innerHTML = `<div class="pv"><nav class="pv-list"><p class="pv-h">${projects.length} projets · ${esc(profile.title)}</p>${projects.map((q, i) => `
        <button class="pv-card" data-p="${q.id}"><span class="pv-n">0${i + 1}</span><b>${esc(q.name)}</b><small>${esc(q.kind)} · ${q.year}</small><span class="pv-s">${esc(q.subtitle)}</span>
        <span class="pv-tags">${Object.values(q.stack).flat().slice(0, 4).map((t) => `<i>${esc(t)}</i>`).join('')}</span></button>`).join('')}
        <div class="pv-more"><button class="os-btn ghost" data-open="skills">${ICON.skills()} Mes compétences</button><button class="os-btn ghost" data-open="contact">${ICON.mail()} Me contacter</button></div></nav><div class="pv-detail"></div></div>`;
      win.body.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => this.renderShowcase(win, b.dataset.p)));
      win.body.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => this.open(b.dataset.open)));
    }
    win.body.querySelectorAll('.pv-card').forEach((b) => b.classList.toggle('on', b.dataset.p === p.id));
    const d = win.body.querySelector('.pv-detail'); d.innerHTML = this.readmeHTML(p); d.scrollTop = 0; this.bindReadme(d);
  }

  // ---------- bloc-notes ----------
  renderNote(win, k) {
    const d = DOCS[k] || DOCS.apropos;
    this.setTitle(win, `${d.name} — Bloc-notes`);
    win.body.innerHTML = `<div class="np-menu"><span>Fichier</span><span>Modifier</span><span>Affichage</span></div><textarea class="np ${d.mono ? 'mono' : ''}" spellcheck="false" aria-label="${esc(d.name)}"></textarea><div class="np-status"><span>UTF-8</span><span>Lecture seule… mais tu peux écrire 😉</span></div>`;
    win.body.querySelector('textarea').value = d.text();
  }

  // ---------- contact ----------
  renderContact(win) {
    this.setTitle(win, 'Contact');
    win.body.innerHTML = `<div class="ct">
      <div class="ct-me">${ICON.user()}<div><b>${esc(profile.name)}</b><span>${esc(profile.title)}</span><span class="ct-tag">${esc(profile.looking)}</span></div></div>
      <a class="ct-row" href="mailto:${esc(profile.email)}?subject=${encodeURIComponent('Alternance — votre candidature')}">${ICON.mail()}<div><b>E-mail</b><span>${esc(profile.email)}</span></div></a>
      <a class="ct-row" href="${esc(profile.linkedin)}" target="_blank" rel="noopener"><svg viewBox="0 0 48 48"><rect x="4" y="4" width="40" height="40" rx="8" fill="#0a66c2"/><path d="M14 20h5v15h-5zM16.5 12a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6zM22 20h4.8v2.1c.7-1.3 2.4-2.5 4.9-2.5 5.2 0 6.3 3.3 6.3 7.7V35h-5v-6.8c0-1.8 0-3.9-2.4-3.9s-2.7 1.8-2.7 3.8V35H22z" fill="#fff"/></svg><div><b>LinkedIn</b><span>${esc(profile.linkedin.replace('https://', ''))}</span></div></a>
      <a class="ct-row" href="${esc(profile.github)}" target="_blank" rel="noopener">${ICON.link()}<div><b>GitHub</b><span>${esc(profile.github.replace('https://', ''))}</span></div></a>
      <div class="ct-actions"><a class="os-btn" href="mailto:${esc(profile.email)}">Écrire un e-mail</a><button class="os-btn ghost" data-copy>Copier l’adresse</button></div></div>`;
    win.body.querySelector('[data-copy]').addEventListener('click', (e) => { navigator.clipboard?.writeText(profile.email).then(() => { e.target.textContent = 'Adresse copiée ✓'; }, () => { e.target.textContent = profile.email; }); });
  }

  // ---------- compétences (façon gestionnaire des tâches) ----------
  renderSkills(win, arg) {
    const sel = arg && !arg.startsWith('g:') ? arg : null; const g = arg?.startsWith('g:') ? arg.slice(2) : sel ? skill(sel)?.group : 'all';
    this.setTitle(win, 'Compétences — Moniteur');
    const list = skills.filter((s) => g === 'all' || s.group === g);
    const avg = (gid) => { const l = skills.filter((s) => s.group === gid); return Math.round(l.reduce((a, s) => a + s.level, 0) / l.length); };
    win.body.innerHTML = `<div class="sk">
      <nav class="sk-tabs"><button data-g="all" class="${g === 'all' ? 'on' : ''}"><b>Tout</b><span>${skills.length} compétences</span></button>${groups.map((x) => `<button data-g="${x.id}" class="${g === x.id ? 'on' : ''}" style="--c:${x.color}"><b>${x.name}</b><span>moyenne ${avg(x.id)} %</span><i style="width:${avg(x.id)}%"></i></button>`).join('')}
        <button class="sk-mind" data-mind>Explorer en 3D (cerveau) →</button></nav>
      <div class="sk-main">
        <div class="sk-table"><div class="sk-row head"><span>Compétence</span><span>Niveau</span><span>Expérience</span><span>Projets</span></div>
          ${list.map((s) => `<button class="sk-row ${s.id === sel ? 'on' : ''}" data-s="${s.id}" style="--c:${group(s.group).color}"><span><i></i>${esc(s.name)}</span><span class="bar"><em style="width:${s.level}%"></em><b>${s.level} %</b></span><span>${esc(s.years || '—')}</span><span>${usedIn(s.id).length || s.count || '—'}</span></button>`).join('')}</div>
        <div class="sk-detail"></div>
      </div></div>`;
    const detail = (id) => {
      const s = skill(id); if (!s) { win.body.querySelector('.sk-detail').innerHTML = '<p class="sk-hint">Sélectionne une compétence pour voir dans quels projets je l’ai utilisée.</p>'; return; }
      const ps = usedIn(id);
      win.body.querySelector('.sk-detail').innerHTML = `<b style="color:${group(s.group).color}">${esc(s.name)}</b><span>${group(s.group).name} · niveau ${s.level} %${s.years ? ` · ${esc(s.years)}` : ''}</span>${s.note ? `<p>${esc(s.note)}</p>` : ''}
        <p class="sk-hint">${ps.length ? 'Utilisée dans :' : 'Compétence transversale, présente dans tous mes projets.'}</p>${ps.map((p) => `<button class="os-btn ghost" data-p="${p.id}">${ICON.md()} ${esc(p.name)}</button>`).join('')}`;
      win.body.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => this.open('projets', b.dataset.p)));
    };
    detail(sel);
    win.body.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => this.renderSkills(win, b.dataset.g === 'all' ? undefined : `g:${b.dataset.g}`)));
    win.body.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { win.body.querySelectorAll('.sk-row.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); detail(b.dataset.s); }));
    win.body.querySelector('[data-mind]').addEventListener('click', () => this.onMind?.());
  }

  // ---------- calculatrice ----------
  renderCalc(win) {
    this.setTitle(win, 'Calculatrice');
    const keys = ['%', 'CE', 'C', '⌫', '1/x', 'x²', '√x', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', ',', '='];
    win.body.innerHTML = `<div class="calc"><div class="calc-top"><span class="calc-expr"></span><output class="calc-out">0</output></div><div class="calc-keys">${keys.map((k) => `<button data-k="${k}" class="${/\d|,|±/.test(k) && k.length < 3 ? 'num' : k === '=' ? 'eq' : ''}">${k}</button>`).join('')}</div></div>`;
    const out = win.body.querySelector('.calc-out'), ex = win.body.querySelector('.calc-expr');
    let cur = '0', acc = null, op = null, fresh = true;
    const fmt = (n) => { if (!Number.isFinite(n)) return 'Impossible de diviser par zéro'; const s = String(+n.toPrecision(12)); return s.replace('.', ','); };
    const num = () => parseFloat(cur.replace(',', '.'));
    const apply = (a, b, o) => ({ '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[o]);
    const show = () => { out.textContent = cur; out.classList.toggle('long', cur.length > 11); };
    const press = (k) => {
      if (/^\d$/.test(k)) { cur = fresh || cur === '0' ? k : cur.length < 16 ? cur + k : cur; fresh = false; }
      else if (k === ',') { if (fresh) { cur = '0,'; fresh = false; } else if (!cur.includes(',')) cur += ','; }
      else if (k === '⌫') { if (!fresh) cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
      else if (k === 'CE') { cur = '0'; fresh = true; }
      else if (k === 'C') { cur = '0'; acc = null; op = null; fresh = true; ex.textContent = ''; }
      else if (k === '±') cur = fmt(-num());
      else if (k === '%') cur = fmt(acc != null ? acc * num() / 100 : num() / 100);
      else if (k === '1/x') { ex.textContent = `1/(${cur})`; cur = fmt(1 / num()); fresh = true; }
      else if (k === 'x²') { ex.textContent = `sqr(${cur})`; cur = fmt(num() ** 2); fresh = true; }
      else if (k === '√x') { ex.textContent = `√(${cur})`; cur = num() < 0 ? 'Entrée non valide' : fmt(Math.sqrt(num())); fresh = true; }
      else if ('+−×÷'.includes(k)) { if (acc != null && op && !fresh) acc = apply(acc, num(), op); else if (acc == null || !fresh) acc = num(); op = k; cur = fmt(acc); ex.textContent = `${cur} ${k}`; fresh = true; }
      else if (k === '=') { if (op != null) { const b = num(); ex.textContent = `${fmt(acc)} ${op} ${cur} =`; cur = fmt(apply(acc, b, op)); acc = null; op = null; fresh = true; } }
      if (/[a-z]/i.test(cur)) { acc = null; op = null; fresh = true; }
      show();
    };
    win.body.querySelector('.calc-keys').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
    win.el.tabIndex = -1;
    win.el.addEventListener('keydown', (e) => {
      const m = { '*': '×', '/': '÷', '-': '−', '+': '+', Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', Delete: 'CE', '.': ',', ',': ',', '%': '%' }[e.key] || (/^\d$/.test(e.key) ? e.key : null);
      if (m) { e.preventDefault(); press(m); }
    });
    setTimeout(() => win.el.focus(), 50);
  }

  // ---------- terminal ----------
  renderTerminal(win) {
    this.setTitle(win, `${profile.name.split(' ')[0].toLowerCase()}@portfolio: ~`);
    win.body.innerHTML = '<div class="term" tabindex="0"><div class="term-out"></div><label class="term-line"><span class="term-ps"></span><input class="term-in" spellcheck="false" autocomplete="off" aria-label="Commande"></label></div>';
    const T = win.body.querySelector('.term'), out = T.querySelector('.term-out'), inp = T.querySelector('.term-in'), ps = T.querySelector('.term-ps');
    const user = profile.name.split(' ')[0].toLowerCase();
    let cwd = []; const hist = []; let hi = 0;
    const tree = { projets: Object.fromEntries(projects.map((p) => [p.id, { 'README.md': `readme:${p.id}`, 'stack.json': `stack-${p.id}`, 'defis.txt': `defis-${p.id}` }])), documents: { 'apropos.txt': 'apropos', 'parcours.txt': 'parcours', 'valeurs.txt': 'valeurs', 'lettre.txt': 'lettre' }, 'competences.txt': 'skills', 'contact.txt': 'contact' };
    const prompt = () => { ps.innerHTML = `<b>${user}@portfolio</b>:<i>~${cwd.length ? '/' + cwd.join('/') : ''}</i>$&nbsp;`; };
    const print = (html, cls = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; out.appendChild(d); T.scrollTop = T.scrollHeight; };
    const resolve = (path = '') => {
      let parts = path.startsWith('/') || path.startsWith('~') ? [] : [...cwd];
      for (const seg of path.replace(/^~\/?/, '').split('/').filter(Boolean)) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); }
      let node = tree; for (const s of parts) { if (node && typeof node === 'object' && s in node) node = node[s]; else return { parts, node: undefined }; }
      return { parts, node };
    };
    const fileText = (ref) => {
      if (ref.startsWith('readme:')) { const p = projects.find((x) => x.id === ref.slice(7)); return `# ${p.full}\n${p.subtitle}\n\n${p.context}\n\n## Stack\n${Object.entries(p.stack).map(([k, v]) => `- ${k} : ${v.join(', ')}`).join('\n')}\n\n## Défis\n${p.challenges.map((c) => `- ${c}`).join('\n')}\n\n## Chiffres\n${p.stats.map(([v, l]) => `- ${l} : ${v}`).join('\n')}`; }
      if (ref === 'skills') return groups.map((g) => `[${g.name}]\n${skills.filter((s) => s.group === g.id).map((s) => `  ${s.name.padEnd(26)} ${'█'.repeat(Math.round(s.level / 10)).padEnd(10, '░')} ${s.level}%`).join('\n')}`).join('\n\n');
      if (ref === 'contact') return `E-mail   : ${profile.email}\nLinkedIn : ${profile.linkedin}\nGitHub   : ${profile.github}`;
      return DOCS[ref]?.text() ?? '';
    };
    const COLORS = { dir: '#5ce1ff', file: '#e9f2ff' };
    const cmds = {
      help: () => print(`<span class="t-h">Commandes disponibles</span>\n${[
        ['whoami', 'qui suis-je'], ['ls [dossier]', 'lister les fichiers'], ['cd <dossier>', 'changer de dossier'], ['cat <fichier>', 'afficher un fichier'], ['projets', 'liste de mes projets'],
        ['open <projet|app>', 'ouvrir une fenêtre (docme, calc, contact…)'], ['competences [groupe]', 'mes compétences (front, back, devops, soft)'], ['contact', 'me contacter'], ['neofetch', 'infos système'],
        ['calc <expression>', 'ex. calc (12+8)*3/2'], ['tree', 'arborescence'], ['history', 'historique'], ['date', 'date et heure'], ['echo <texte>', 'répéter'], ['clear', 'effacer'], ['exit', 'fermer le terminal'],
      ].map(([c, d]) => `  <b>${c.padEnd(22)}</b>${d}`).join('\n')}\n\nAstuce : Tab complète, ↑/↓ parcourt l’historique.`, 'pre'),
      whoami: () => print(`${esc(profile.name)} — ${esc(profile.title)}\n${esc(profile.stack)}\n${esc(profile.looking)}\n« ${esc(profile.quote)} »`, 'pre'),
      pwd: () => print(`/home/${user}${cwd.length ? '/' + cwd.join('/') : ''}`),
      ls: (a) => { const { node } = resolve(a[0] || ''); if (node === undefined) return print(`ls: ${esc(a[0])} : aucun fichier ou dossier de ce type`, 'err'); if (typeof node !== 'object') return print(esc(a[0])); print(Object.keys(node).map((k) => `<span style="color:${typeof node[k] === 'object' ? COLORS.dir : COLORS.file}">${esc(k)}${typeof node[k] === 'object' ? '/' : ''}</span>`).join('   ')); },
      cd: (a) => { const { parts, node } = resolve(a[0] || '~'); if (node === undefined || typeof node !== 'object') return print(`cd: ${esc(a[0])} : n'est pas un dossier`, 'err'); cwd = parts; prompt(); },
      cat: (a) => { if (!a[0]) return print('cat: nom de fichier manquant', 'err'); const { node } = resolve(a[0]); if (node === undefined) return print(`cat: ${esc(a[0])} : aucun fichier de ce type`, 'err'); if (typeof node === 'object') return print(`cat: ${esc(a[0])} : est un dossier`, 'err'); print(esc(fileText(node)), 'pre'); },
      tree: () => { const walk = (n, pre) => Object.entries(n).map(([k, v], i, arr) => { const last = i === arr.length - 1; const line = `${pre}${last ? '└── ' : '├── '}${typeof v === 'object' ? `<span style="color:${COLORS.dir}">${esc(k)}/</span>` : esc(k)}`; return typeof v === 'object' ? [line, ...walk(v, pre + (last ? '    ' : '│   '))] : [line]; }).flat(); print(['~', ...walk(tree, '')].join('\n'), 'pre'); },
      projets: () => print(projects.map((p) => `<b>${p.id.padEnd(8)}</b> ${esc(p.full)} <span class="t-dim">(${esc(p.kind)}, ${p.year})</span>`).join('\n') + '\n\n<span class="t-dim">→ open docme  ·  cat projets/docme/README.md</span>', 'pre'),
      competences: (a) => { const m = { front: 'front', frontend: 'front', back: 'back', backend: 'back', devops: 'devops', soft: 'soft' }; const g = m[(a[0] || '').toLowerCase()]; const txt = fileText('skills'); print(esc(g ? txt.split('\n\n').find((b) => b.startsWith(`[${group(g).name}]`)) : txt), 'pre'); },
      contact: () => print(`E-mail   : <a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a>\nLinkedIn : <a href="${esc(profile.linkedin)}" target="_blank" rel="noopener">${esc(profile.linkedin)}</a>\nGitHub   : <a href="${esc(profile.github)}" target="_blank" rel="noopener">${esc(profile.github)}</a>`, 'pre'),
      open: (a) => {
        const t = (a[0] || '').toLowerCase(); const p = projects.find((x) => x.id === t || x.name.toLowerCase() === t);
        const apps = { calc: ['calc'], calculatrice: ['calc'], contact: ['contact'], competences: ['skills'], skills: ['skills'], projets: ['projets'], fichiers: ['explorer', 'projets'], documents: ['explorer', 'documents'], terminal: ['terminal'], github: null, linkedin: null };
        if (p) { this.open('projets', p.id); return print(`Ouverture de ${esc(p.name)}…`); }
        if (t === 'github' || t === 'linkedin') { window.open(profile[t], '_blank', 'noopener'); return print(`Ouverture de ${t}…`); }
        if (apps[t]) { this.open(...apps[t]); return print(`Ouverture de ${t}…`); }
        print(`open: « ${esc(t)} » introuvable. Essaie : ${projects.map((x) => x.id).join(', ')}, calc, contact, competences, github`, 'err');
      },
      neofetch: () => print(`<span class="nf"><span class="nf-logo">${'██╗   ██╗\n╚██╗ ██╔╝\n ╚████╔╝ \n  ╚██╔╝  \n   ██║   \n   ╚═╝   '}</span><span><b>${user}@portfolio</b>\n─────────────────\n<b>OS</b>      YassineOS 1.0 (three.js)\n<b>Rôle</b>    ${esc(profile.title)}\n<b>Stack</b>   ${esc(profile.stack)}\n<b>Projets</b> ${projects.length}\n<b>Skills</b>  ${skills.length}\n<b>Statut</b>  ${esc(profile.looking)}\n<b>Uptime</b>  motivé depuis 2022</span></span>`, 'pre'),
      calc: (a) => { const r = calcExpr(a.join(' ')); print(r === null ? 'calc: expression invalide (ex. calc (2+3)*4)' : esc(String(+r.toPrecision(12)).replace('.', ',')), r === null ? 'err' : ''); },
      date: () => print(new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'medium' })),
      echo: (a) => print(esc(a.join(' '))),
      history: () => print(hist.map((h, i) => `${String(i + 1).padStart(4)}  ${esc(h)}`).join('\n'), 'pre'),
      clear: () => { out.innerHTML = ''; },
      exit: () => this.close(win),
      sudo: (a) => print(a.join(' ').match(/embauche|hire|recrute/i) ? `[sudo] mot de passe pour recruteur : ********\n<span class="ok">Accès accordé.</span> Prochaine étape : <a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a> 😄` : `${user} n'est pas dans le fichier sudoers. Cet incident sera signalé.`, 'pre'),
      rm: () => print('rm: opération refusée — ce portfolio est en lecture seule 🙂', 'err'),
    };
    cmds.dir = cmds.ls; cmds.type = cmds.cat; cmds.cls = cmds.clear; cmds.aide = cmds.help; cmds.skills = cmds.competences; cmds.projects = cmds.projets;
    const run = (line) => {
      print(`${ps.innerHTML}${esc(line)}`, 'echo');
      const t = line.trim(); if (!t) return; hist.push(t); hi = hist.length;
      const [c, ...a] = t.split(/\s+/); const f = cmds[c.toLowerCase()];
      if (f) f(a); else print(`${esc(c)} : commande introuvable. Tape <b>help</b> pour la liste.`, 'err');
    };
    win.run = (line) => { run(line); inp.focus(); };
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { run(inp.value); inp.value = ''; }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) inp.value = hist[--hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ''; }
      else if (e.key === 'Tab') {
        e.preventDefault(); const parts = inp.value.split(' '); const last = parts.pop();
        let opts;
        if (!parts.length) opts = Object.keys(cmds).filter((c) => c.startsWith(last));
        else { const dir = last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) : ''; const { node } = resolve(dir); opts = node && typeof node === 'object' ? Object.keys(node).filter((k) => k.startsWith(last.slice(dir.length))).map((k) => dir + k + (typeof node[k] === 'object' ? '/' : '')) : []; if (parts[0] === 'open') opts = opts.concat(projects.map((p) => p.id).filter((k) => k.startsWith(last))); }
        if (opts.length === 1) inp.value = [...parts, opts[0]].join(' '); else if (opts.length > 1) print(opts.map(esc).join('   '));
      } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
    });
    T.addEventListener('click', () => { if (!getSelection().toString()) inp.focus(); });
    prompt();
    print(`YassineOS [version 1.0] — terminal du portfolio\nTape <b>help</b> pour commencer, ou <b>projets</b> pour voir mes projets.\n`, 'pre');
    setTimeout(() => inp.focus(), 60);
  }
}

// petit analyseur d'expressions arithmétiques (sans eval)
function calcExpr(src) {
  const s = src.replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, ''); let i = 0;
  const peek = () => s[i];
  const num = () => { const m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
  const factor = () => { if (peek() === '-') { i++; return -factor(); } if (peek() === '+') { i++; return factor(); } if (peek() === '(') { i++; const v = expr(); if (s[i++] !== ')') throw 0; return v; } let v = num(); while (peek() === '^') { i++; v = v ** factor(); } if (peek() === '%') { i++; v /= 100; } return v; };
  const term = () => { let v = factor(); while (peek() === '*' || peek() === '/') { const o = s[i++]; const b = factor(); v = o === '*' ? v * b : v / b; } return v; };
  const expr = () => { let v = term(); while (peek() === '+' || peek() === '-') { const o = s[i++]; const b = term(); v = o === '+' ? v + b : v - b; } return v; };
  try { if (!s) return null; const v = expr(); return i === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
