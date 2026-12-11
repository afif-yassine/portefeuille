// Tout le contenu du portfolio. Modifie ce fichier pour changer les textes,
// les compétences, les projets ou la ville d'atterrissage de l'intro.

export const profile = {
  name: 'Yassine Afif',
  title: 'Développeur Full-Stack',
  stack: 'Java · Spring Boot · React · Python · FastAPI',
  quote: 'Pas un alternant invisible, mais un futur pilier technique.',
  pitch:
    "Je ne viens pas « tenter ma chance ». Je viens vous proposer un accord clair : vous m'offrez un cadre exigeant, je deviens en quelques mois un junior fiable, autonome sur un périmètre précis, qui fait gagner du temps à votre équipe au lieu d'en consommer.",
  looking: 'Candidature alternance · proposition directe',
  // Ville où la caméra atterrit pendant l'intro (latitude / longitude).
  city: { name: 'Paris', country: 'France', lat: 48.8566, lon: 2.3522 },
  email: 'yassine.afif.ma@gmail.com',
  linkedin: 'https://www.linkedin.com/in/yassine-afif',
  github: 'https://github.com/afif-yassine',
};

export const about = {
  differences: [
    ['Autodidacte structuré', "J'apprends vite, mais surtout bien. Je ne me contente pas de faire fonctionner : je comprends pourquoi ça fonctionne."],
    ['Vision long terme', "Je ne cherche pas un stage jetable. Mon objectif : devenir un profil que vous aurez envie de garder après l'alternance."],
    ['Travail propre dès le début', "Tests, logs, documentation. Ce n'est pas du temps perdu, c'est du temps investi."],
    ["Impact sur l'équipe", 'Libérer du temps pour vos seniors en prenant en charge ce qui les ralentit.'],
  ],
  timeline: [
    ['2022 – 2024', 'Formation développement', 'Formation universitaire en développement logiciel (Java, Spring Boot, bases de données). Projets DOCME et LabSIV, UML et architecture.'],
    ['2023 – 2024', 'React & écosystème moderne', 'Formation autodidacte intensive : React & hooks, FastAPI & Python, Docker & conteneurisation.'],
    ['2025', 'Recherche d’alternance', 'À la recherche d’une entreprise exigeante qui veut investir sur un profil junior structuré.'],
  ],
  values: [
    ['Transparence', 'je préfère dire « je ne sais pas encore » que mentir.'],
    ['Rigueur', 'un code propre coûte moins cher qu’un code qui « marche ».'],
    ['Autonomie progressive', 'je pose des questions au début, puis je deviens autonome.'],
    ['Humilité', 'je sais qu’il me reste énormément à apprendre.'],
    ['Engagement', 'si je prends un sujet, je le mène au bout.'],
  ],
};

export const groups = [
  { id: 'front', name: 'Frontend', color: '#38bdf8' },
  { id: 'back', name: 'Backend', color: '#a78bfa' },
  { id: 'devops', name: 'DevOps', color: '#34d399' },
  { id: 'soft', name: 'Soft skills', color: '#fbbf24' },
];

export const skills = [
  { id: 'react', name: 'React / Hooks', group: 'front', level: 85, years: '2 ans', count: 5 },
  { id: 'js', name: 'JavaScript ES6+', group: 'front', level: 90, years: '3 ans', count: 8 },
  { id: 'html', name: 'HTML5 / CSS3', group: 'front', level: 85, years: '3 ans', count: 10 },
  { id: 'mui', name: 'Material-UI', group: 'front', level: 80, years: '1 an', count: 4 },
  { id: 'responsive', name: 'Responsive Design', group: 'front', level: 80, years: '2 ans', count: 6 },
  { id: 'vite', name: 'Vite / Webpack', group: 'front', level: 70, years: '1 an', count: 3 },

  { id: 'java', name: 'Java / Spring Boot', group: 'back', level: 85, years: '2 ans', count: 4 },
  { id: 'python', name: 'Python / FastAPI', group: 'back', level: 75, years: '1 an', count: 2 },
  { id: 'rest', name: 'REST APIs', group: 'back', level: 85, years: '2 ans', count: 6 },
  { id: 'postgres', name: 'PostgreSQL', group: 'back', level: 75, years: '1 an', count: 3 },
  { id: 'jwt', name: 'JWT / Auth', group: 'back', level: 80, years: '1 an', count: 3 },
  { id: 'springsec', name: 'Spring Security', group: 'back', level: 75, years: '1 an', count: 2 },

  { id: 'docker', name: 'Docker', group: 'devops', level: 75, years: '1 an', count: 4 },
  { id: 'git', name: 'Git / GitHub', group: 'devops', level: 85, years: '3 ans', count: 15 },
  { id: 'linux', name: 'Linux', group: 'devops', level: 70, years: '2 ans', count: 5 },
  { id: 'cicd', name: 'CI/CD', group: 'devops', level: 65, years: '6 mois', count: 2 },
  { id: 'nginx', name: 'Nginx', group: 'devops', level: 60, years: '6 mois', count: 1 },

  { id: 'self', name: 'Autodidacte', group: 'soft', level: 95, note: 'Formation continue, veille tech' },
  { id: 'doc', name: 'Documentation', group: 'soft', level: 90, note: 'Code propre, commentaires utiles' },
  { id: 'problem', name: 'Résolution de problèmes', group: 'soft', level: 90, note: 'Debug méthodique, analyse' },
  { id: 'team', name: "Travail d'équipe", group: 'soft', level: 85, note: 'Communication, collaboration' },
  { id: 'time', name: 'Gestion du temps', group: 'soft', level: 80, note: 'Priorisation, deadlines' },
  { id: 'adapt', name: 'Adaptabilité', group: 'soft', level: 85, note: 'Nouvelles technos, changements' },
];

export const projects = [
  {
    id: 'docme',
    name: 'DOCME',
    full: 'DOCME – Cabinet médical digital',
    kind: 'Projet académique',
    year: 2024,
    subtitle: 'Plateforme complète de gestion pour cabinets médicaux',
    context:
      "Projet de fin d'études visant à digitaliser la gestion quotidienne d'un cabinet médical : patients, rendez-vous et génération de certificats médicaux.",
    stack: {
      Frontend: ['React', 'Material-UI', 'React Router'],
      Backend: ['Java', 'Spring Boot', 'Spring Security', 'JWT'],
      'Base de données': ['MySQL', 'JPA/Hibernate'],
      Outils: ['Maven', 'Postman', 'Git'],
    },
    stats: [['4 mois', 'Durée'], ['~8 000', 'Lignes'], ['15+', 'Features'], ['Haute', 'Complexité']],
    challenges: [
      'Gestion des rôles (médecin, secrétaire) avec droits différenciés',
      'Sécurisation des données médicales sensibles (RGPD)',
    ],
    skills: ['react', 'mui', 'js', 'java', 'springsec', 'jwt', 'rest', 'git', 'doc'],
  },
  {
    id: 'labsiv',
    name: 'LabSIV',
    full: 'LabSIV – Gestion de projets de recherche',
    kind: 'Projet académique',
    year: 2024,
    subtitle: 'Plateforme de suivi pour laboratoires scientifiques',
    context:
      "Projet universitaire structuré comme un vrai projet client : gestion des projets de recherche, gestion des rôles, suivi de l'avancement et tableau de bord analytique.",
    stack: {
      Frontend: ['React', 'Material-UI', 'Axios'],
      Backend: ['Java', 'Spring Boot', 'REST API'],
      'Base de données': ['PostgreSQL', 'Spring Data JPA'],
      Outils: ['Docker', 'Docker Compose', 'Git', 'Maven'],
    },
    stats: [['3 mois', 'Durée'], ['~6 500', 'Lignes'], ['12+', 'Features'], ['Moyenne-haute', 'Complexité']],
    challenges: ['Architecture structurée comme pour un vrai client', 'Tableau de bord analytique et suivi des rôles'],
    skills: ['react', 'mui', 'js', 'java', 'rest', 'postgres', 'docker', 'git', 'team'],
  },
  {
    id: 'meteo',
    name: 'API Météo',
    full: 'API Météo structurée',
    kind: 'Projet personnel',
    year: 2024,
    subtitle: "Service d'agrégation de données météorologiques",
    context:
      'Projet orienté data et APIs : transformer des données météo brutes de sources externes (OpenWeather…) en API propre, documentée et exploitable par des applications frontend.',
    stack: {
      Backend: ['Python', 'FastAPI', 'Pydantic'],
      'Base de données': ['PostgreSQL', 'SQLAlchemy'],
      API: ['REST API', 'OpenAPI/Swagger'],
      Outils: ['Docker', 'Alembic', 'Pytest'],
    },
    stats: [['2 mois', 'Durée'], ['~3 500', 'Lignes'], ['8+', 'Features'], ['Moyenne', 'Complexité']],
    challenges: [
      'Modélisation optimale des données temporelles',
      'Gestion efficace des requêtes externes (rate limiting)',
      'Cache intelligent',
    ],
    skills: ['python', 'rest', 'postgres', 'docker', 'doc', 'problem'],
  },
  {
    id: 'devops',
    name: 'Industrialisation DevOps',
    full: 'Industrialisation DevOps',
    kind: 'Projet personnel',
    year: 2024,
    subtitle: 'Du script bricolé au service production-ready',
    context:
      "Transformer des scripts qui « marchent chez moi » en services exploitables proprement, déployables et maintenables par d'autres développeurs.",
    stack: {
      Scripting: ['Python', 'Bash'],
      Conteneurs: ['Docker', 'Docker Compose'],
      Monitoring: ['Logging structuré', 'Health checks'],
      Outils: ['Git', "Variables d'environnement", 'CI/CD'],
    },
    stats: [['1 mois', 'Durée'], ['~2 000', 'Lignes'], ['5+', 'Features'], ['Faible-moyenne', 'Complexité']],
    challenges: ['Rendre des scripts déployables et maintenables par d’autres', 'Logs structurés et health checks'],
    skills: ['python', 'docker', 'linux', 'cicd', 'git', 'nginx', 'doc', 'self'],
  },
];
