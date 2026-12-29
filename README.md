# Sport & repas

**Site en ligne (GitHub Pages) :**
https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/

Application web personnelle (PWA statique, sans compte, sans backend, sans tracker) pour le quotidien de Valentin à partir du **lundi 4 janvier 2027** : emploi du temps universitaire, séances de musculation haut du corps et abdos avec vidéos portrait en lecture automatique, dîners rapides (10 à 15 min) et courses contextuelles au Super U d'Arradon.

---

## Règles métier

- **Navigation en trois sections uniquement** : `Accueil`, `Sport`, `Repas`. Aucun logo ni titre d'application en en-tête, aucun onglet `Semaine` ni `Suivi`.
- **Courses contextuelles** : la liste de courses (Super U Arradon, 40 à 50 € maximum, un grand sac) n'apparaît que les jours où `courses` est renseigné (dans `Repas` et sur la carte principale de `Accueil`). Les autres jours, aucun bloc courses n'est affiché.
- **Repas du soir uniquement** : sans viande ni charcuterie, **poisson autorisé**, recettes simples et rapides (10–15 min). Aucun petit-déjeuner, déjeuner ou collation n'est affiché ni calculé.
- **Vendredi soir et week-end chez les parents (Pordic)** : pas de dîner ni de séance par défaut. L'application reste pilotée par les données : si un vendredi ou un week-end se passe à Arradon, il suffit de renseigner `repas` et/ou `sport` dans `data/planning.json`.
- **Sport à partir du jeudi 7 janvier 2027** : haut du corps et abdos uniquement (pectoraux, bras, dos, épaules, abdos). **Aucun exercice de jambes.** Séances le soir (ou matin), jamais le midi.
- **Aucun transport affiché** : ni bus, ni arrêt, ni ligne.
- **Bascule automatique après la première semaine** : du 4 au 10 janvier 2027 (et avant le 4 janvier, avec ouverture directe sur le lundi 4), un sélecteur discret permet de parcourir les 7 jours de la semaine de lancement. À partir du lundi 11 janvier 2027 (ou dès que `data/planning.json` ne contient plus que 2 jours), l'interface bascule automatiquement en mode **Aujourd'hui / Demain**.
- **Bilan de fin de mois** : fenêtre pop-up affichée une seule fois par mois (dernier jour du mois ou 1er jour du mois suivant, à partir de fin janvier 2027) à partir de l'historique `localStorage`, avec estimations prudentes en fourchette.

---

## Direction artistique & typographie

- **Palette** : fond crème chaud `#F6F3EC`, cartes blanches `#FFFFFF` (bordure `#E8E3D9`), vert profond `#1E5B45` (carte principale, sport, navigation active), vert vif `#2FA36B` (progression, cochage, validation), corail vif `#FF6B4A` (action principale unique par écran), jaune solaire `#FFC53D` (repères ponctuels, courses, totaux), surface vert très clair `#DCE8DF` (repas, jours calmes), texte `#232B26` et secondaire `#525B55`.
- **Mode clair unique** : choix assumé pour conserver des couleurs franches et contrastées sans compromis.
- **Typographie auto-hébergée** (`assets/fonts/*.woff2`, fonctionnelle hors ligne) : **Manrope** (titres et grands chiffres tabulaires) et **DM Sans** (textes et boutons).

---

## Format de `data/planning.json`

Toute donnée quotidienne vit dans `data/planning.json`. Le code ne contient aucun planning en dur.

### Champs racine

| Champ | Type | Description |
|---|---|---|
| `version` | nombre | Version du schéma (`4`) |
| `misAJourLe` | chaîne ISO | Horodatage de la dernière mise à jour par Muse |
| `debutApplication` | `YYYY-MM-DD` | Date de début (`2027-01-04`). Avant cette date, l'accueil ouvre directement ce jour |
| `finSemaineLancement` | `YYYY-MM-DD` | Fin de la navigation 7 jours temporaire (`2027-01-10`) |
| `sportDebut` | `YYYY-MM-DD` | Date d'activation du sport (`2027-01-07`) |
| `jours` | tableau | Liste des journées disponibles |

### Champs d'un objet dans `jours[]`

| Champ | Type | Obligatoire | Description |
|---|---|---|---|
| `date` | `YYYY-MM-DD` | Oui | Date locale du jour |
| `lieu` | chaîne | Recommandé | `Arradon` ou `Pordic` |
| `typeJour` | chaîne | Non | `arradon`, `retour-parents`, ou `chez-parents` |
| `noteJour` | chaîne | Non | Mention courte si retour/week-end chez les parents |
| `cours` | tableau | Non | `[{ debut, fin, titre, enseignant?, type? }]` — ne jamais inventer de salle |
| `courses` | objet ou `null` | Non | `{ debut, fin?, magasin, budgetMax, articles: [{ id, nom, quantite, prix, rayon, basique? }] }` — mettre `null` les jours sans courses |
| `sport` | objet ou `null` | Non | `{ debut, dureeEstimee, caloriesEstimees, titre, groupes, echauffement?, exercices, retourAuCalme? }` |
| `repas` | objet ou `null` | Non | `{ heure, nom, tempsPreparation, tempsCuisson, calories, proteines, ingredients: [{ nom, quantite, articleId? }], etapes: [string] }` |

### Exemple complet — journée avec cours, courses, séance et dîner

```json
{
  "date": "2027-01-14",
  "lieu": "Arradon",
  "typeJour": "arradon",
  "cours": [
    { "debut": "09:00", "fin": "12:00", "titre": "Français (Orthographe)", "enseignant": "A. Billon" },
    { "debut": "13:30", "fin": "15:30", "titre": "Anglais", "enseignant": "C. Raveneau" }
  ],
  "courses": {
    "debut": "16:30",
    "fin": "17:15",
    "magasin": "Super U Arradon",
    "budgetMax": 50,
    "articles": [
      { "id": "oeufs-6", "nom": "Œufs plein air", "quantite": "Boîte de 6", "prix": 2.3, "rayon": "Frais" },
      { "id": "thon-naturel", "nom": "Thon au naturel", "quantite": "140 g égouttés", "prix": 2.35, "rayon": "Poisson et conserves" }
    ]
  },
  "sport": {
    "debut": "18:45",
    "dureeEstimee": 30,
    "caloriesEstimees": 150,
    "titre": "Dos, bras et abdos",
    "groupes": ["Dos", "Bras", "Abdos"],
    "echauffement": [{ "id": "echauffement-dos", "duree": 120, "repos": 15 }],
    "exercices": [
      { "id": "rowing-buste-penche", "series": 4, "reps": 10, "fourchette": "10 à 12 rép.", "repos": 60 },
      { "id": "ouverture-dos", "series": 2, "reps": 15, "fourchette": "12 à 15 rép.", "repos": 45 },
      { "id": "curls-lents", "series": 3, "reps": 10, "fourchette": "8 à 10 rép.", "repos": 60 },
      { "id": "rotations-russes", "series": 2, "reps": 16, "fourchette": "16 à 20 rot.", "repos": 45 }
    ],
    "retourAuCalme": [{ "id": "retour-calme", "duree": 120, "repos": 0 }]
  },
  "repas": {
    "heure": "19:45",
    "nom": "Omelette 3 œufs et pain complet",
    "tempsPreparation": 4,
    "tempsCuisson": 6,
    "calories": 520,
    "proteines": 29,
    "ingredients": [
      { "nom": "Œufs", "quantite": "3 pièces", "articleId": "oeufs-6" }
    ],
    "etapes": [
      "Bats les œufs avec sel et poivre.",
      "Cuis 5 minutes à la poêle légèrement huilée."
    ]
  }
}
```

### Exemple — journée chez les parents (Pordic)

```json
{
  "date": "2027-01-16",
  "lieu": "Pordic",
  "typeJour": "chez-parents",
  "noteJour": "Week-end à Pordic",
  "cours": [],
  "courses": null,
  "sport": null,
  "repas": null
}
```

---

## Identifiants d'exercices disponibles (`data/exercises.json`)

| ID | Nom | Groupe |
|---|---|---|
| `echauffement-epaules` | Mobilité épaules et bras | Échauffement |
| `echauffement-dos` | Mobilité colonne et omoplates | Échauffement |
| `pompes` | Pompes classiques | Pectoraux |
| `curls-biceps` | Curls biceps | Bras |
| `curls-lents` | Curls prise serrée (tempo lent) | Bras |
| `bird-dog` | Bird-dog contrôlé | Dos |
| `rowing-buste-penche` | Rowing buste penché | Dos |
| `ouverture-dos` | Ouverture d'omoplates | Dos |
| `developpe-epaules` | Développé épaules | Épaules |
| `gainage` | Gainage planche | Abdos |
| `crunchs` | Crunchs contrôlés | Abdos |
| `rotations-russes` | Rotations russes | Abdos |
| `retour-calme` | Étirements haut du corps | Retour au calme |
| `etirement-nuque` | Relâchement nuque et trapèzes | Retour au calme |

---

## Routine quotidienne de Muse (tous les matins à 6 h)

À partir du lundi 11 janvier 2027 :
1. Retirer les jours passés (`date < aujourd'hui`) de `data/planning.json`.
2. Conserver **aujourd'hui** et ajouter **demain** dans `jours[]` (avec les vrais cours, `sport` haut du corps sans doublons 2 à 3 fois/semaine, dîner 10–15 min sans viande, `courses` uniquement le jour prévu, et `null` le vendredi soir / week-end à Pordic).
3. Mettre à jour `misAJourLe` en ISO 8601.
4. Pousser le commit sur `main` : GitHub Pages publie automatiquement et le Service Worker (`network-first` sur `data/planning.json`) affiche la nouvelle journée immédiatement.

---

## Crédits et licences des vidéos d'exercices

Toutes les vidéos sont stockées localement en format portrait recadré (`540 × 720`, H.264 muet, boucle courte) dans `assets/videos/` avec posters dans `assets/images/exercises/`. Aucun crédit n'est affiché dans l'interface utilisateur.

| Fichier | Exercice | Source | Licence |
|---|---|---|---|
| `echauffement-epaules.mp4` | Mobilité épaules et bras | Mixkit #40752 | Mixkit Stock Video Free License |
| `pompes.mp4` | Pompes classiques | Mixkit #11544 | Mixkit Stock Video Free License |
| `curls-biceps.mp4` | Curls biceps | Mixkit #1313 | Mixkit Stock Video Free License |
| `curls-lents.mp4` | Curls prise serrée | Mixkit #40788 | Mixkit Stock Video Free License |
| `bird-dog.mp4` | Bird-dog / Mobilité dos | Mixkit #5574 | Mixkit Stock Video Free License |
| `rowing-buste-penche.mp4` | Rowing buste penché | Wikimedia Commons — FitnessScape (`Bent-over row`) | CC BY 3.0 |
| `ouverture-dos.mp4` | Ouverture d'omoplates | Mixkit #48558 | Mixkit Stock Video Free License |
| `developpe-epaules.mp4` | Développé épaules | Mixkit #42899 | Mixkit Stock Video Free License |
| `gainage.mp4` | Gainage planche | Mixkit #36813 | Mixkit Stock Video Free License |
| `crunchs.mp4` | Crunchs contrôlés | Mixkit #4591 | Mixkit Stock Video Free License |
| `rotations-russes.mp4` | Rotations russes | Mixkit #49230 | Mixkit Stock Video Free License |
| `retour-calme.mp4` | Étirements haut du corps | Mixkit #45761 | Mixkit Stock Video Free License |
| `etirement-nuque.mp4` | Relâchement nuque et trapèzes | Mixkit #5065 | Mixkit Stock Video Free License |

---

## Tests locaux

```bash
node --test tests/logic.test.mjs
```
