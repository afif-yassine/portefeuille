# Portefeuille 3D — Yassine Afif

Portfolio interactif en 3D temps réel de **Yassine Afif**, développeur Full-Stack à la recherche d'une **alternance**.

Au lieu d'une page classique, le visiteur vit une petite expérience de jeu vidéo :

1. **La Terre en 3D** : on la fait tourner à la souris, puis la caméra plonge sur Paris jusqu'à la tour Eiffel (vraies données 3D de Google).
2. **Vol jusqu'à l'est de Paris**, puis scan du visage.
3. **Le bureau 3D** : on y déplace un avatar à mon image, avec quatre zones :
   - **Compétences** : plongée dans un cerveau 3D. Chaque lobe représente un domaine (Backend, Frontend, DevOps, Soft skills), et les projets tournent autour.
   - **Ordinateur** : un bureau façon Windows, avec le dossier « Mes projets », un explorateur de fichiers, un terminal, une calculatrice et des documents.
   - **Parcours** : formation et expériences.
   - **Contact**.

Une **vue classique** (texte simple) est disponible à tout moment pour les recruteurs pressés.

## Contrôles

| Action | Commande |
| --- | --- |
| Marcher | Flèches ou ZQSD, ou clic sur le sol |
| Courir | Maj |
| Tourner la caméra | Glisser avec la souris |
| Zoom | Molette |
| Recentrer la caméra | C |

## Stack technique

- **Three.js** : rendu 3D, post-traitement (bloom, occlusion ambiante, étalonnage), qualité adaptative selon la machine
- **3d-tiles-renderer** + **Google Photorealistic 3D Tiles** : la Terre et Paris en 3D
- **GSAP** : animations et transitions
- **Vite** : build et serveur de développement
- **Blender** (scripts Python dans `blender/`) : avatar, rig et export GLB
- Modèles et textures **Poly Haven** (CC0)

## Lancer en local

```bash
npm install
npm run dev
```

La Terre et Paris en 3D ont besoin d'une clé API Google Maps Platform (Map Tiles API). Crée un fichier `.env.local` à la racine :

```
VITE_GOOGLE_TILES_KEY=ta_clé
```

Sans clé, le site fonctionne quand même : l'intro passe directement au scan, puis au bureau.

> La clé finit dans le JavaScript publié. Restreins-la toujours à ton nom de domaine (référents HTTP) dans la Google Cloud Console avant de mettre le site en ligne.

## Build de production

```bash
npm run build
```

Le site statique est généré dans `dist/`. Il se déploie tel quel sur Vercel avec le préréglage Vite.

## Licence

GPL-3.0, voir [LICENSE](LICENSE).
