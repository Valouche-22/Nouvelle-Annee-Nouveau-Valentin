# Mon programme — Sport & repas

**Site publié (GitHub Pages) :**
https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/

Application web personnelle (PWA statique hors-ligne, sans compte, sans backend, sans tracker) conçue d'abord pour téléphone afin de suivre au quotidien l'emploi du temps universitaire, les séances de musculation haut du corps et abdos, une médiathèque de **120 exercices**, les dîners rapides du soir et les courses contextuelles.

---

## Règles métier

- **Date en premier, en haut, une seule fois** sur `Accueil`, `Sport` et `Repas`, avec un sélecteur de jour synchronisé entre les trois onglets et conservé au rechargement via l'ancre d'URL (`#accueil/2027-01-04`, `#sport/2027-01-07`, `#sport/2027-01-07/exercices`, `#repas/2027-01-04`).
- **Aucun mélange de jours** : chaque journée affiche uniquement ce qui s'y passe réellement. Un jour sans séance n'affiche aucune séance (ni sur l'Accueil, ni dans l'onglet Sport).
- **Trois onglets uniquement** : `Accueil`, `Sport` (sous-vues `Mes séances` et `Exercices`), `Repas`. Aucun logo, aucun onglet `Semaine`, aucun onglet `Suivi`, aucun onglet `Courses` permanent.
- **Haut du corps et abdos uniquement** : pectoraux, dos, biceps, triceps, épaules, abdos. **Aucun exercice de jambes, fessiers ou mollets**, nulle part.
- **Repas du soir uniquement** : sans viande ni charcuterie, **poisson autorisé**, recettes simples et rapides (10–15 min), avec découvertes régulières (libellé discret `Découverte` via `"decouverte": true`). Aucun écran petit-déjeuner, déjeuner ni collation.
- **Vendredi soir et week-end chez les parents** : aucun dîner ni séance par défaut ; état sobre sans texte de remplissage. Si Valentin reste à Arradon un week-end, il suffit de renseigner `sport` et/ou `repas` dans `data/planning.json`.
- **Courses contextuelles** : visibles uniquement les jours contenant une liste `courses`, avec produits précis (marque ou gamme, format, quantité, prix estimé, promotion optionnelle `promo`, image produit optionnelle `image`), priorité **U Premier Prix** puis **Marque U**. Les produits du petit-déjeuner (lait chocolaté, flocons, fruits — jamais de café ni de thé) apparaissent uniquement dans la liste de courses, sans écran petit-déjeuner. Les règles d'organisation (Super U Arradon, 40–50 € max, un grand sac) sont des consignes pour Muse, jamais affichées en slogan dans l'interface.
- **Retours vers Muse** : après un repas (`J'ai aimé` / `Moyen` / `Pas aimé`) et en fin de séance (`Trop facile` / `Bien` / `Trop dur`), Valentin peut enregistrer son ressenti + un commentaire optionnel en `localStorage`, puis l'envoyer à Muse en un appui (`navigator.share` sur téléphone, sinon copie presse-papiers). Les retours en attente peuvent être envoyés groupés en un seul message sans doublon.
- **Aucun transport affiché** : ni bus, ni arrêt, ni ligne.
- **Démarrage et bascule automatique** : avant le lundi 4 janvier 2027, ouverture directe sur le lundi 4. Sélecteur discret 7 jours du 4 au 10 janvier 2027, puis bascule automatique en mode **Aujourd'hui / Demain** dès le lundi 11 janvier (ou dès que `data/planning.json` ne contient que 2 jours).
- **Bilan de fin de mois** : pop-up affichée une seule fois par mois (dernier jour du mois ou 1er du suivant, dès fin janvier 2027) à partir de l'historique `localStorage`, avec estimations prudentes en fourchette.

---

## Palette et typographie

- **Aplats francs, aucun dégradé, palette verte signature restaurée** :
  - Fond crème chaud : `#F6F3EC` · Cartes : `#FFFFFF` · Bordures : `#E8E3D9`
  - Principal vert profond : `#1E5B45` (grande carte principale, sport, navigation active, actions principales, en-tête courses, texte blanc)
  - Vert vif : `#2FA36B` (progression sur `#DCE8DF`, validation, cases cochées, séries/répétitions, texte `#232B26`)
  - Énergie corail vif : `#FF6B4A` (bouton d'action principal du moment, accents clés, texte `#232B26`)
  - Soleil jaune chaleureux : `#FFC53D` (écran de repos, repères culinaires, promos, texte `#232B26`)
  - Surface douce vert très clair : `#DCE8DF` (repas, surfaces secondaires, boutons secondaires texte `#1E5B45`)
  - Fond sombre éventuel : `#143C2E` (texte blanc) · Texte : `#232B26` / `#5A645D` · Danger : `#B83232`
- **Typographie auto-hébergée** (`assets/fonts/*.woff2`, fonctionnelle hors ligne) : **Manrope** (dates, titres, grands chiffres) et **DM Sans** (textes, filtres et boutons).

---

## Médiathèque (`data/exercises.json`)

**Compteur réel de musculation : 120 exercices** (+ 5 fiches d'échauffement / retour au calme comptées séparément) :

| Groupe principal | Nombre d'exercices |
|---|---:|
| Pectoraux | 24 |
| Dos | 24 |
| Biceps | 15 |
| Triceps | 15 |
| Épaules | 18 |
| Abdos | 24 |
| **Total musculation** | **120** |

### Schéma d'une fiche dans `data/exercises.json`

```json
{
  "id": "pompes",
  "nom": "Pompes classiques",
  "synonymes": ["pecs", "pectoraux", "push up"],
  "categorie": "musculation",
  "groupe": "Pectoraux",
  "groupesSecondaires": ["Triceps", "Épaules", "Abdos"],
  "materiel": "Poids du corps",
  "materielCategorie": "Poids du corps",
  "studioCompatible": true,
  "niveau": "Débutant",
  "typeMouvement": "Polyarticulaire",
  "type": "reps",
  "seriesDefaut": 4,
  "repsDefaut": 10,
  "fourchette": "8 à 12 rép.",
  "formatHabituel": "4 × 8 à 12 rép.",
  "reposDefaut": 75,
  "consigne": "Descends la poitrine en contrôle avec les coudes à 45°, puis repousse franchement.",
  "consignes": [
    "Mains légèrement plus larges que les épaules, corps gainé en ligne droite de la tête aux talons.",
    "Descends la poitrine en contrôle avec les coudes à 45°, puis repousse franchement.",
    "Inspire à la descente, expire sur la poussée."
  ],
  "erreurFrequente": "Laisser le bassin tomber ou écarter les coudes à 90°.",
  "video": "./assets/videos/pompes.mp4",
  "poster": "./assets/images/exercises/pompes.webp",
  "videoSource": "Mixkit #11544",
  "videoLicence": "Mixkit Stock Video Free License"
}
```

---

## Vidéos : droits, vérification et ajout progressif

Le site GitHub Pages étant public, aucune vidéo protégée n'est téléchargée ni réhébergée :
- **18 fiches** (dont tous les exercices de la première séance et les mouvements de base au studio) utilisent des vidéos locales portrait recadrées (`540 × 720`, H.264 muet) avec posters WebP légers (`assets/images/exercises/*.webp`), toutes issues de sources libres vérifiées fichier par fichier :
  - **Mixkit Stock Video Free License** : `#11544` (`pompes`), `#40784` (`pompes-tempo`), `#1313` (`curls-biceps`), `#40788` (`curls-lents`), `#21272` (`curl-barre-ez`), `#5574` (`bird-dog` / `echauffement-dos`), `#48558` (`ouverture-dos`), `#42899` (`developpe-epaules`), `#36813` (`gainage`), `#4591` (`crunchs`), `#49230` (`rotations-russes`, `releve-genoux-assis`), `#40752` (`echauffement-epaules`), `#553` (`echauffement-ouverture`), `#45761` (`retour-calme`), `#5065` (`etirement-nuque`).
  - **Wikimedia Commons — CC BY 3.0** : FitnessScape `Bent-over row` (`rowing-buste-penche`).
- **27 fiches** intègrent le lecteur officiel `youtube-nocookie.com` à la demande dans la fiche exercice (chaînes ScottHermanFitness, LIVESTRONG, NASM, Calisthenicmovement, Howcast, Children's Hospital Colorado, Buff Dudes — vérifiés via l'API oEmbed officielle, sans téléchargement).
- **80 fiches** de la médiathèque générale proposent une fiche technique complète et honnête (3 consignes + erreur fréquente + format), prêtes à recevoir une vidéo libre vérifiée ou filmée par Valentin.
- **Autoplay maîtrisé** : aucun autoplay dans la médiathèque (posters WebP `loading="lazy"` uniquement). La lecture automatique muette en boucle est réservée à l'exercice actif en séance guidée et à la fiche exercice ouverte.
- **Pour ajouter une vidéo filmée par Valentin** : encoder en MP4 H.264 portrait (`540×720` ou `720×1280`, 24–30 fps, muet, `-movflags +faststart`, 1–3 Mo) dans `assets/videos/<id>.mp4`, extraire la première image en WebP (`assets/images/exercises/<id>.webp`), puis renseigner `video`, `poster`, `videoSource: "Valentin"` et `videoLicence: "Usage personnel"`. Si la vidéothèque dépasse ~100 Mo à terme, un hébergement externe statique (Cloudflare R2 gratuit jusqu'à 10 Go de stockage / egress gratuit, ou Backblaze B2) permet de stocker les MP4 sans alourdir Git tout en gardant le site 100 % statique.

---

## Format de `data/planning.json`

### Champs racine

| Champ | Type | Description |
|---|---|---|
| `version` | nombre | Version du schéma (`6`) |
| `misAJourLe` | chaîne ISO | Horodatage de la dernière mise à jour par Muse |
| `debutApplication` | `YYYY-MM-DD` | Date d'entrée en vigueur (`2027-01-04`) |
| `finSemaineLancement` | `YYYY-MM-DD` | Fin du sélecteur 7 jours (`2027-01-10`) |
| `sportDebut` | `YYYY-MM-DD` | Première date de sport autorisée (`2027-01-07`) |
| `jours` | tableau | Liste des journées affichables |

### Exemple complet — journée avec cours, courses, séance et dîner

```json
{
  "date": "2027-01-14",
  "typeJour": "arradon",
  "cours": [
    { "debut": "09:00", "fin": "12:00", "titre": "Français (Orthographe)", "enseignant": "A. Billon" }
  ],
  "courses": {
    "debut": "16:30",
    "fin": "17:15",
    "prixDate": "2027-01-14",
    "prixSource": "Courses U Arradon",
    "articles": [
      {
        "id": "spaghetti-500",
        "nom": "Spaghetti complets",
        "marque": "U Premier Prix",
        "format": "500 g",
        "quantite": "1 paquet",
        "prix": 1.45,
        "rayon": "Épicerie salée",
        "promo": "-10 % Carte U",
        "image": "https://exemple-courses-u/produit.jpg"
      }
    ]
  },
  "sport": {
    "debut": "18:45",
    "dureeEstimee": 30,
    "caloriesEstimees": 150,
    "titre": "Dos, triceps et abdos",
    "groupes": ["Dos", "Triceps", "Abdos"],
    "materiel": "Élastique · Chaise",
    "echauffement": [{ "id": "echauffement-dos", "duree": 120, "repos": 15 }],
    "exercices": [
      { "id": "rowing-elastique-assis", "series": 4, "reps": 12, "fourchette": "12 à 15 rép.", "repos": 60 },
      { "id": "ouverture-dos", "series": 3, "reps": 15, "fourchette": "12 à 15 rép.", "repos": 45 },
      { "id": "dips-chaise", "series": 3, "reps": 10, "fourchette": "8 à 12 rép.", "repos": 60 },
      { "id": "dead-bug", "series": 3, "reps": 10, "fourchette": "8 à 10 / côté", "repos": 45 }
    ],
    "retourAuCalme": [{ "id": "retour-calme", "duree": 120, "repos": 0 }]
  },
  "repas": {
    "heure": "19:45",
    "nom": "Spaghetti au thon et sauce tomate",
    "decouverte": true,
    "tempsPreparation": 3,
    "tempsCuisson": 10,
    "calories": 580,
    "proteines": 34,
    "ingredients": [
      { "nom": "Spaghetti complets", "quantite": "80 g", "articleId": "spaghetti-500" }
    ],
    "etapes": [
      "Cuis les pâtes 9 minutes dans l'eau bouillante salée.",
      "Égoutte et mélange avec le thon et la sauce tomate."
    ]
  }
}
```

### Exemple — journée chez les parents

```json
{
  "date": "2027-01-16",
  "typeJour": "chez-parents",
  "cours": [],
  "courses": null,
  "sport": null,
  "repas": null
}
```

---

## Format du texte de retour envoyé à Muse

Chaque retour enregistré génère une ligne courte (les retours en attente sont regroupés ligne par ligne, sans doublon) :

```text
Repas du mardi 5 janvier — Wraps au thon, fromage frais et crudités : j'ai aimé. Commentaire : Super frais
Séance du jeudi 7 janvier — Haut du corps et abdos : bien.
```

---

## Répartition des rôles et routine quotidienne de Muse (tous les matins à 6 h)

Antigravity gère le code principal, l'architecture et le design. Muse gère ensuite au quotidien — sans toucher au code — les mises à jour dans `data/planning.json` (et les ajouts éventuels dans `data/exercises.json`) :

À partir du lundi 11 janvier 2027 :
1. Retirer les jours passés (`date < aujourd'hui`) de `data/planning.json`.
2. Conserver **aujourd'hui** et ajouter **demain** dans `jours[]` :
   - Cours réels sans inventer de salle, aucun transport.
   - Sport haut du corps (2 séances + 1 facultative/semaine, progression douce semaines 1–2 puis hausse des répétitions/séries, jamais 3 variantes d'un même mouvement dans une séance, jamais le midi, rien le vendredi soir ni chez les parents).
   - Dîner 10–15 min sans viande (poisson autorisé) uniquement les soirs à Arradon, avec nouvelles découvertes (`"decouverte": true`) et réutilisation des paquets ouverts pour éviter le gaspillage.
   - Courses uniquement les jours de courses, en privilégiant **U Premier Prix** puis **Marque U** (40–50 €, un grand sac), incluant les produits du petit-déjeuner (sans café ni thé, lait chocolaté bienvenu), avec les champs optionnels `promo` et `image` (fiche produit Courses U ; si l'image échoue ou est absente, la ligne reste propre sans trou).
3. Mettre à jour `misAJourLe` et pousser sur `main`. Le Service Worker `v6` ([sw.js](sw.js)) applique une stratégie `network-first` (`cache: 'no-store'`) sur `data/planning.json` et `data/exercises.json` afin d'afficher immédiatement la mise à jour du matin tout en conservant le fonctionnement hors-ligne.

---

## Tests et publication

```bash
node --test tests/logic.test.mjs
```

La publication sur GitHub Pages est automatique à chaque `git push origin main`.
