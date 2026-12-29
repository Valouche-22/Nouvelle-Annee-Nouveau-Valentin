# Sport & repas

> **Application en ligne (GitHub Pages) :** **[https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/](https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/)**

Application web mobile-first pensée pour le quotidien de Valentin (L1 Licence professorat des écoles, studio à Arradon la semaine, retour à Pordic le week-end) : emploi du temps universitaire, trajets bus utiles, séances de musculation guidées (haut du corps et abdos), courses Super U Arradon et repas du soir végétariens.

---

## Règles métier intégrées

- **Aucune donnée codée en dur** : tout le contenu quotidien vit dans [`data/planning.json`](data/planning.json).
- **Alimentation sans viande** : aucun produit carné ni charcuterie dans les repas ou les courses (et pas de poisson en première semaine). Protéines via œufs, produits laitiers (fromage blanc, feta), légumineuses (lentilles corail, pois chiches, haricots rouges) et tofu.
- **Repas du soir uniquement** : le midi est géré hors application (rien d'affiché ni calculé sur le midi).
- **Haut du corps et abdos uniquement** : pectoraux, bras (biceps/triceps), dos, épaules et abdos. **Aucun exercice de jambes** nulle part.
- **Calories & protéines (estimations)** : chaque dîner affiche ses calories et protéines estimées ; chaque séance affiche les calories dépensées estimées. Aucun total journée inventé.
- **Démarrage & navigation première semaine temporaire** :
  - Avant le **lundi 4 janvier 2027**, la page d'accueil ouvre directement le lundi 4 janvier sans écran vide.
  - Du **4 au 10 janvier 2027**, une barre de 7 jours (`Lun 4` → `Dim 10`) permet de naviguer dans toute la semaine (et les pastilles de la semaine dans **Suivi** sont cliquables).
  - **À partir du lundi 11 janvier 2027** (`date > finSemaineLancement`), cette barre disparaît automatiquement sans toucher au code pour revenir au fonctionnement normal **Aujourd'hui / Demain** mis à jour chaque matin par Muse.
- **Début du sport** : jeudi **7 janvier 2027** (`sportDebut: "2027-01-07"`). Avant cette date, aucune séance n'est affichée.
- **Récap de fin de mois** : une fenêtre récapitulative s'ouvre automatiquement **uniquement le dernier jour du mois ou le 1er du mois suivant**, une seule fois par mois, à partir de l'historique local réel (séances faites, calories dépensées estimées, fourchette prudente de perte de gras estimée en précisant que la balance peut peu bouger si la masse musculaire augmente). Impossible à ouvrir en avance depuis l'interface normale.
- **Hors ligne (PWA)** : `sw.js` met en cache l'interface tout en privilégiant toujours le réseau (`network-first`) pour `data/planning.json` afin que chaque mise à jour de Muse apparaisse immédiatement dès qu'il y a du réseau.

---

## Format de `data/planning.json` (guide pour Muse)

### Objet racine

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `version` | `number` | Oui | Version du schéma (`2`). |
| `misAJourLe` | `string` | Non | Horodatage ISO de la mise à jour (ex. `"2027-01-11T06:00:00+01:00"`). |
| `debutApplication` | `string` | Non | Date d'entrée en vigueur (`"2027-01-04"` par défaut). |
| `finSemaineLancement` | `string` | Non | Fin de la navigation semaine temporaire (`"2027-01-10"` par défaut). |
| `sportDebut` | `string` | Non | Date à partir de laquelle le sport est affiché (`"2027-01-07"` par défaut). |
| `jours` | `Array<Jour>` | Oui | Liste des journées (toute la 1re semaine du 4 au 10 janv., puis aujourd'hui + demain à partir du 11 janv.). |

### Objet `Jour` (élément de `jours[]`)

Tout bloc absent ou à `null` (`cours`, `trajets`, `courses`, `sport`, `repas`) est simplement masqué sans jamais laisser de section vide.

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `date` | `string` | **Oui** | Date locale au format strict `YYYY-MM-DD`. |
| `lieu` | `string` | Non | `"Arradon"` la semaine, `"Pordic"` le week-end. |
| `cours` | `Array<Cours>` | Non | Cours universitaires du jour. |
| `trajets` | `Array<Trajet>` | Non | Trajets bus utiles (ex. Kicéo ligne 4, arrêt La Brèche). |
| `courses` | `Courses \| null` | Non | Créneau et liste Courses U (Super U Arradon). |
| `sport` | `Sport \| null` | Non | Séance guidée (à partir du `2027-01-07`, soir ou matin, jamais le midi sauf très longue pause). |
| `repas` | `Repas \| null` | Non | Repas du soir végétarien pour 1 personne uniquement. |

### `cours[]` et `trajets[]`

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `debut` | `string` | Oui | Heure de début (`HH:MM`). |
| `fin` | `string` | Non | Heure de fin (`HH:MM`). |
| `titre` | `string` | Oui | Intitulé exact du cours ou du trajet. |
| `enseignant` | `string` | Non | Nom de l'enseignant si connu. |
| `lieu` | `string` | Non | Salle ou arrêt de bus **uniquement si connu** (ne jamais inventer). |
| `type` | `string` | Non | Étiquette courte (`"CM"`, `"TD"`, `"Évaluation"`). |

### `courses`

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `debut` / `fin` | `string` | Oui / Non | Créneau prévu (`HH:MM`). |
| `magasin` | `string` | Non | Ex. `"Super U Arradon"`. |
| `arret` | `string` | Non | Ex. `"Arrêt La Brèche (ligne 4)"`. |
| `budgetMax` | `number` | Non | Plafond indicatif en euros (`50` par défaut ; viser `40` à `50 €`). |
| `note` | `string` | Non | Précision courte (volume 1 grand sac, contenu couvert). |
| `articles` | `Array<Article>` | **Oui** | Produits sans viande (`{ id, nom, quantite, prix, rayon }`). |

### `sport`

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `debut` / `fin` | `string` | Oui / Non | Heure prévue (`fin` calculée automatiquement via `debut + dureeEstimee` si omise). |
| `dureeEstimee` | `number` | Non | Durée estimée en minutes (`25` à `40` min pour une reprise). |
| `caloriesEstimees` | `number` | Recommandé | Dépense énergétique estimée prudente en kcal (ex. `165`). |
| `titre` | `string` | Non | Titre de la séance. |
| `groupes` | `Array<string>` | Non | Groupes ciblés (`"Pectoraux"`, `"Bras"`, `"Dos"`, `"Épaules"`, `"Abdos"`). |
| `note` | `string` | Non | Conseil d'exécution ou progression prévue. |
| `echauffement` | `Array<Exercice>` | Non | Étapes d'échauffement (un échauffement haut du corps est ajouté par défaut si omis). |
| `exercices` | `Array<Exercice>` | **Oui** | Exercices principaux (par `id` de `data/exercises.json` ou définis librement en ligne). |
| `retourAuCalme` | `Array<Exercice>` | Non | Étirements de fin (un retour au calme est ajouté par défaut si omis). |

Chaque exercice accepte : `id`, `nom`, `groupe`, `type` (`"reps"` ou `"duree"`), `series`, `reps` ou `duree` (en secondes), `repos` (secondes), `charge`, `consigne`, `animation` ou `illustration`.

### `repas` (dîner uniquement, sans viande)

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `heure` | `string` | Non | Heure indicative (`"19:30"` par défaut). |
| `nom` | `string` | **Oui** | Nom du plat. |
| `tempsPreparation` | `number` | Non | Minutes de préparation. |
| `tempsCuisson` | `number` | Non | Minutes de cuisson. |
| `calories` | `number` | Recommandé | Calories estimées du dîner (kcal). |
| `proteines` | `number` | Recommandé | Protéines estimées du dîner (g). |
| `note` | `string` | Non | Astuce pratique (conservation, réutilisation le lendemain). |
| `ingredients` | `Array<{ nom, quantite }>` | Non | Ingrédients pour 1 personne. |
| `etapes` | `Array<string>` | Non | Étapes courtes dans l'ordre. |

---

## Exemples complets

### Exemple 1 — Journée complète (cours, courses, séance et dîner)

```json
{
  "date": "2027-01-11",
  "lieu": "Arradon",
  "cours": [
    {
      "debut": "09:00",
      "fin": "12:00",
      "titre": "Français (Grammaire)",
      "enseignant": "E. Verre",
      "type": "CM"
    }
  ],
  "trajets": [
    {
      "debut": "14:00",
      "fin": "14:15",
      "titre": "Bus Kicéo ligne 4 vers Super U Arradon",
      "lieu": "Arrêt La Brèche"
    }
  ],
  "courses": {
    "debut": "14:15",
    "fin": "14:55",
    "magasin": "Super U Arradon",
    "arret": "Arrêt La Brèche (ligne 4)",
    "budgetMax": 50,
    "note": "Plein de la semaine, sans viande, tient dans un grand sac.",
    "articles": [
      { "id": "oeufs-12", "nom": "Œufs plein air", "quantite": "Boîte de 12", "prix": 3.4, "rayon": "Frais et végétal" },
      { "id": "tofu-ferme", "nom": "Tofu ferme nature", "quantite": "2 × 140 g", "prix": 3.15, "rayon": "Frais et végétal" }
    ]
  },
  "sport": {
    "debut": "18:30",
    "dureeEstimee": 30,
    "caloriesEstimees": 170,
    "titre": "Pectoraux, bras et abdos",
    "groupes": ["Pectoraux", "Bras", "Abdos"],
    "note": "+1 répétition par rapport à la semaine 1.",
    "echauffement": [{ "id": "echauffement-epaules", "duree": 60, "repos": 15 }],
    "exercices": [
      { "id": "pompes", "series": 3, "reps": 10, "repos": 60 },
      { "id": "dips-chaise", "series": 3, "reps": 11, "repos": 60 },
      { "id": "crunchs", "series": 3, "reps": 16, "repos": 40 },
      { "id": "gainage", "series": 3, "duree": 40, "repos": 45 }
    ],
    "retourAuCalme": [{ "id": "etirement-haut-corps", "duree": 60, "repos": 0 }]
  },
  "repas": {
    "heure": "19:45",
    "nom": "Dahl express de lentilles corail, épinards et œufs mollets",
    "tempsPreparation": 5,
    "tempsCuisson": 15,
    "calories": 540,
    "proteines": 34,
    "note": "Simple à la casserole, zéro viande.",
    "ingredients": [
      { "nom": "Lentilles corail sèches", "quantite": "80 g" },
      { "nom": "Œufs", "quantite": "2 pièces" },
      { "nom": "Épinards surgelés", "quantite": "150 g" }
    ],
    "etapes": [
      "Fais mijoter les lentilles 12 min avec 250 ml d'eau et un peu de curry.",
      "Cuis les œufs 6 min à l'eau bouillante puis ajoute les épinards 3 min dans les lentilles."
    ]
  }
}
```

### Exemple 2 — Journée de repos sans courses (week-end à Pordic)

```json
{
  "date": "2027-01-17",
  "lieu": "Pordic",
  "cours": [],
  "trajets": [],
  "courses": null,
  "sport": null,
  "repas": {
    "heure": "19:30",
    "nom": "Bol de légumes, tartines œufs durs et fromage frais",
    "tempsPreparation": 5,
    "tempsCuisson": 10,
    "calories": 510,
    "proteines": 31,
    "note": "Dimanche de repos avant le retour à Arradon.",
    "ingredients": [
      { "nom": "Œufs", "quantite": "2 pièces" },
      { "nom": "Pain complet", "quantite": "2 tranches (~70 g)" },
      { "nom": "Fromage frais", "quantite": "40 g" },
      { "nom": "Légumes chauds ou soupe", "quantite": "1 bol" }
    ],
    "etapes": [
      "Cuis les œufs 9 min à l'eau bouillante puis écale-les.",
      "Tartine le pain complet de fromage frais, ajoute les œufs et sers avec le bol chaud."
    ]
  }
}
```

---

## Bibliothèque d'exercices (`data/exercises.json`)

Haut du corps et abdos uniquement (zéro exercice de jambes), avec échauffements et retours au calme dédiés :

- **Échauffement** : `echauffement-epaules`, `echauffement-dos-buste`
- **Pectoraux** : `pompes`, `pompes-inclinees`, `pompes-declines`
- **Bras** : `pompes-diamant`, `dips-chaise`, `curls-biceps`, `curls-marteau`, `extensions-triceps`
- **Dos** : `rowing-sac`, `rowing-unilateral`, `superman`, `oiseau-buste-penche`
- **Épaules** : `elevations-laterales`, `developpe-epaules`
- **Abdos** : `gainage`, `gainage-lateral`, `crunchs`, `dead-bug`
- **Retour au calme** : `etirement-haut-corps`, `etirement-dos-epaules`

---

## Routine quotidienne de Muse (à 6 h chaque matin, après la première semaine)

À partir du **lundi 11 janvier 2027**, la navigation semaine se désactive toute seule et l'application affiche **Aujourd'hui** + **Demain**. Chaque matin à 6 h :

1. Lire `data/planning.json` sur la branche `main`.
2. Retirer de `jours[]` toutes les dates strictement antérieures à aujourd'hui (`date < aujourd'hui`).
3. Vérifier la journée d'aujourd'hui (changements d'emploi du temps) et ajouter l'objet complet de **demain** (`aujourd'hui + 1 jour`) :
   - cours réels sans inventer de salle ;
   - repas du soir **sans viande**, avec `calories` et `proteines` estimées (rien pour le midi) ;
   - séance de sport (soir ou matin, jamais le midi, sans exercices de jambes) avec `caloriesEstimees`, `echauffement` et `retourAuCalme` les jours d'entraînement, ou `null` les jours de repos ;
   - courses Super U Arradon (arrêt La Brèche, 40–50 € max, 1 grand sac, sans viande) les jours de courses.
4. Mettre à jour `misAJourLe`, valider le JSON, puis committer et pousser `data/planning.json` sur `main` : GitHub Pages republie automatiquement.

---

## Tests locaux

```bash
node --test
```
