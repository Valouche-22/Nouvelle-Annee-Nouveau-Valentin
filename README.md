# Sport & repas

> **Application en ligne (GitHub Pages) :** **[https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/](https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/)**

Application web mobile-first destinée au quotidien de Valentin (L1 Licence professorat des écoles à Arradon) : emploi du temps universitaire, trajets, séances de musculation guidées (haut du corps et abdos), courses au Super U d'Arradon et repas du soir.

---

## Principes et règles métier

- **Aucune donnée codée en dur** : tout le contenu quotidien vit dans [`data/planning.json`](data/planning.json).
- **Toujours deux jours affichés** : le jour actuel (`Aujourd'hui`) et le lendemain (`Demain`).
- **Date d'entrée en vigueur** : lundi **4 janvier 2027** (cours, courses et repas du soir).
- **Début du sport** : jeudi **7 janvier 2027** (`sportDebut: "2027-01-07"`). Avant cette date, aucune séance de sport n'est affichée, même si un bloc `sport` figurait dans les données.
- **Ce qui est volontairement exclu** : aucun exercice de jambes, aucun repas du midi, aucun compte utilisateur, aucun tracker.
- **Fonctionnement hors ligne** : PWA légère (`manifest.webmanifest` + `sw.js`). L'application reste consultable dans le bus ou au Super U sans réseau ; les cases cochées des courses et l'historique des séances sont enregistrés localement (`localStorage`).

---

## Format de `data/planning.json` (guide pour Muse)

Chaque matin à **6 h 00**, Muse met à jour uniquement le fichier [`data/planning.json`](data/planning.json) puis pousse le commit sur la branche `main`.

### Structure racine

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `version` | `number` | Oui | Version du schéma (`1`). |
| `misAJourLe` | `string` | Non | Horodatage ISO de la dernière mise à jour (ex. `"2027-01-07T06:00:00+01:00"`). |
| `sportDebut` | `string` | Non | Date ISO à partir de laquelle les séances sont affichées (par défaut `"2027-01-07"`). |
| `jours` | `Array<Jour>` | Oui | Liste des journées disponibles (en pratique : aujourd'hui et demain). |

### Objet `Jour` (élément de `jours[]`)

Chaque bloc optionnel (`cours`, `trajets`, `courses`, `sport`, `repas`) peut être mis à `null` ou omis : l'interface n'affichera jamais de section vide.

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `date` | `string` | **Oui** | Date locale au format strict `YYYY-MM-DD` (ex. `"2027-01-07"`). |
| `lieu` | `string` | Non | Ville ou contexte affiché en en-tête (ex. `"Arradon"` ou `"Pordic"`). |
| `cours` | `Array<Cours>` | Non | Cours universitaires du jour. |
| `trajets` | `Array<Trajet>` | Non | Déplacements ou bus utiles (ex. trajet vers l'arrêt La Brèche). |
| `courses` | `Courses \| null` | Non | Créneau et liste de courses Super U. |
| `sport` | `Sport \| null` | Non | Séance de musculation du jour (à partir du `2027-01-07`). |
| `repas` | `Repas \| null` | Non | Recette du repas du soir uniquement (pour 1 personne). |

### Bloc `cours[]` et `trajets[]`

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `debut` | `string` | Oui | Heure de début au format 24 h `HH:MM` (ex. `"08:30"`). |
| `fin` | `string` | Non | Heure de fin `HH:MM` (ex. `"10:30"`). |
| `titre` | `string` | Oui | Intitulé du cours ou du trajet. |
| `lieu` | `string` | Non | Salle, bâtiment ou arrêt de bus (ex. `"Bât. B · Salle 204"`). |
| `type` | `string` | Non | Étiquette courte pour les cours (ex. `"CM"`, `"TD"`). |

### Bloc `courses`

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `debut` | `string` | Oui | Heure prévue de début des courses (`HH:MM`). |
| `fin` | `string` | Non | Heure prévue de fin (`HH:MM`). |
| `magasin` | `string` | Non | Nom du magasin (ex. `"Super U Arradon"`). |
| `arret` | `string` | Non | Arrêt de bus associé (ex. `"Arrêt La Brèche"`). |
| `budgetMax` | `number` | Non | Plafond indicatif en euros (par défaut `50`, cible `40` à `50 €`). |
| `note` | `string` | Non | Précision courte (ex. volume dans un grand sac). |
| `articles` | `Array<Article>` | **Oui** | Liste des produits à acheter. |

Chaque élément de `articles[]` :

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `id` | `string` | Recommandé | Identifiant stable unique dans la journée (sert à mémoriser la case cochée dans `localStorage`). |
| `nom` | `string` | **Oui** | Nom du produit. |
| `quantite` | `string` | Non | Quantité ou conditionnement (ex. `"600 g (4 filets)"`). |
| `prix` | `number` | Non | Prix estimé en euros (nombre décimal, ex. `7.8`). |
| `rayon` | `string` | Non | Rayon du magasin pour regrouper la liste (ex. `"Frais"`, `"Épicerie"`). |

### Bloc `sport`

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `debut` | `string` | Oui | Heure de début (`HH:MM`), le soir ou éventuellement le matin. |
| `fin` | `string` | Non | Heure de fin (`HH:MM`) ; calculée automatiquement via `debut + dureeEstimee` si absente. |
| `dureeEstimee` | `number` | Non | Durée estimée en minutes (par défaut `30`). |
| `titre` | `string` | Non | Titre court de la séance (ex. `"Pectoraux, bras et abdos"`). |
| `groupes` | `Array<string>` | Non | Groupes musculaires ciblés (ex. `["Pectoraux", "Bras", "Abdos"]`). |
| `note` | `string` | Non | Consigne générale ou échauffement rapide. |
| `exercices` | `Array<Exercice>` | **Oui** | Liste ordonnée des exercices de la séance. |

Chaque élément de `exercices[]` peut :
1. **Réutiliser un exercice de [`data/exercises.json`](data/exercises.json)** via son `id` (et surcharger uniquement `series`, `reps`, `duree`, `repos`, `charge` ou `consigne`), **ou**
2. **Définir un nouvel exercice libre** directement dans `planning.json` (`nom`, `type`, `series`, `reps` ou `duree`, `repos`, `consigne`, et optionnellement `animation` ou `illustration`).

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `id` | `string` | Si bibliothèque | Identifiant d'un exercice présent dans `data/exercises.json`. |
| `nom` | `string` | Si personnalisé | Nom affiché à l'écran (optionnel si `id` existe dans la bibliothèque). |
| `groupe` | `string` | Non | Groupe musculaire affiché (`"Pectoraux"`, `"Bras"`, `"Dos"`, `"Épaules"`, `"Abdos"`). |
| `type` | `"reps" \| "duree"` | Non | Mode répétitions à valider ou minuteur en secondes. |
| `series` | `number` | Non | Nombre de séries (ex. `4`). |
| `reps` | `number` | Si `"reps"` | Nombre de répétitions par série (ex. `12`). |
| `duree` | `number` | Si `"duree"` | Durée d'une série en secondes (ex. `40`). |
| `repos` | `number` | Non | Temps de repos en secondes après chaque série (ex. `60`). |
| `charge` | `string` | Non | Indication optionnelle de charge (ex. `"Sac 6 kg"`). |
| `consigne` | `string` | Non | Position, mouvement et point de vigilance. |
| `animation` | `string` | Non | Clé d'animation SVG intégrée (voir tableau ci-dessous) ; sinon animation générique propre. |
| `illustration` | `string` | Non | Chemin relatif ou URL d'une image/GIF si Muse souhaite fournir un visuel personnalisé. |

### Bloc `repas` (repas du soir uniquement)

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `heure` | `string` | Non | Heure indicative dans la chronologie (`"19:30"` par défaut). |
| `nom` | `string` | **Oui** | Nom du plat. |
| `tempsPreparation` | `number` | Non | Temps de préparation en minutes. |
| `tempsCuisson` | `number` | Non | Temps de cuisson en minutes. |
| `proteines` | `number` | Non | Apport approximatif en grammes de protéines (ex. `48`). |
| `note` | `string` | Non | Indication pratique (poêle unique, conservation, etc.). |
| `ingredients` | `Array<{ nom, quantite }>` | Non | Liste des ingrédients pour **1 personne**. |
| `etapes` | `Array<string>` | Non | Étapes courtes dans l'ordre. |

---

## Exemple complet d'une journée (avec sport, courses et repas)

```json
{
  "date": "2027-01-07",
  "lieu": "Arradon",
  "cours": [
    {
      "debut": "08:30",
      "fin": "10:30",
      "titre": "Didactique des mathématiques",
      "lieu": "Bât. B · Salle 108",
      "type": "CM"
    },
    {
      "debut": "14:00",
      "fin": "16:30",
      "titre": "Connaissance du système éducatif",
      "lieu": "Amphi A",
      "type": "CM"
    }
  ],
  "trajets": [
    {
      "debut": "16:35",
      "fin": "16:50",
      "titre": "Bus vers Super U Arradon",
      "lieu": "Descente arrêt La Brèche"
    }
  ],
  "courses": {
    "debut": "16:50",
    "fin": "17:20",
    "magasin": "Super U Arradon",
    "arret": "Arrêt La Brèche",
    "budgetMax": 45,
    "note": "Complément rapide de fin de semaine",
    "articles": [
      {
        "id": "skyr-nature",
        "nom": "Skyr nature",
        "quantite": "450 g",
        "prix": 2.35,
        "rayon": "Frais"
      },
      {
        "id": "escalopes-dinde",
        "nom": "Escalopes de dinde",
        "quantite": "400 g",
        "prix": 5.4,
        "rayon": "Boucherie"
      }
    ]
  },
  "sport": {
    "debut": "18:15",
    "dureeEstimee": 30,
    "titre": "Haut du corps · Pectoraux, dos et abdos",
    "groupes": ["Pectoraux", "Dos", "Bras", "Abdos"],
    "note": "Échauffement épaules et poignets 3 min avant de démarrer.",
    "exercices": [
      { "id": "pompes", "series": 4, "reps": 12, "repos": 60 },
      { "id": "rowing-sac", "series": 4, "reps": 12, "repos": 60, "charge": "Sac chargé" },
      { "id": "dips-chaise", "series": 3, "reps": 12, "repos": 60 },
      { "id": "curls-biceps", "series": 3, "reps": 12, "repos": 50, "charge": "Sac ou haltères" },
      { "id": "gainage", "series": 3, "duree": 40, "repos": 45 },
      { "id": "superman", "series": 3, "reps": 15, "repos": 45 }
    ]
  },
  "repas": {
    "heure": "19:30",
    "nom": "Omelette 3 œufs, haricots verts et riz basmati",
    "tempsPreparation": 5,
    "tempsCuisson": 12,
    "proteines": 36,
    "note": "Rapide après la séance de sport.",
    "ingredients": [
      { "nom": "Œufs", "quantite": "3 pièces" },
      { "nom": "Haricots verts surgelés", "quantite": "180 g" },
      { "nom": "Riz basmati cuit", "quantite": "180 g" },
      { "nom": "Huile d'olive", "quantite": "1 c. à café" },
      { "nom": "Sel, poivre, herbes", "quantite": "Au goût" }
    ],
    "etapes": [
      "Réchauffe les haricots verts à la poêle 6 minutes avec un filet d'huile d'olive.",
      "Bats les 3 œufs dans un bol avec sel, poivre et herbes.",
      "Verse les œufs dans la poêle à feu moyen et laisse prendre 3 à 4 minutes.",
      "Sers immédiatement avec le riz réchauffé."
    ]
  }
}
```

---

## Bibliothèque d'exercices intégrée (`data/exercises.json`)

Tous les exercices intégrés ciblent uniquement le **haut du corps** et les **abdos** (zéro exercice de jambes) et disposent de leur propre animation SVG légère :

| `id` | Nom | Groupe | Type par défaut |
| --- | --- | --- | --- |
| `pompes` | Pompes classiques | Pectoraux | Répétitions (`4 × 12`) |
| `pompes-inclinees` | Pompes inclinées | Pectoraux | Répétitions (`4 × 14`) |
| `pompes-declines` | Pompes déclinées | Pectoraux | Répétitions (`3 × 10`) |
| `pompes-diamant` | Pompes diamant | Bras (Triceps) | Répétitions (`3 × 10`) |
| `dips-chaise` | Dips sur chaise | Bras (Triceps) | Répétitions (`3 × 12`) |
| `curls-biceps` | Curls biceps | Bras (Biceps) | Répétitions (`4 × 12`) |
| `curls-marteau` | Curls marteau | Bras (Biceps) | Répétitions (`3 × 12`) |
| `extensions-triceps` | Extensions triceps au-dessus de la tête | Bras (Triceps) | Répétitions (`3 × 12`) |
| `rowing-sac` | Rowing buste penché | Dos | Répétitions (`4 × 12`) |
| `rowing-unilateral` | Rowing unilatéral avec appui | Dos | Répétitions (`3 × 12`) |
| `superman` | Superman | Dos (Lombaires) | Répétitions (`3 × 15`) |
| `oiseau-buste-penche` | Oiseau buste penché | Dos · Épaules | Répétitions (`3 × 15`) |
| `elevations-laterales` | Élévations latérales | Épaules | Répétitions (`3 × 15`) |
| `developpe-epaules` | Développé épaules | Épaules | Répétitions (`3 × 12`) |
| `gainage` | Gainage planche | Abdos | Durée (`3 × 40 s`) |
| `gainage-lateral` | Gainage latéral | Abdos (Obliques) | Durée (`2 × 30 s`) |
| `crunchs` | Crunchs contrôlés | Abdos | Répétitions (`3 × 18`) |
| `releves-jambes` | Relevés de jambes au sol | Abdos (Bas) | Répétitions (`3 × 12`) |
| `mountain-climbers` | Mountain climbers | Abdos · Cardio | Durée (`3 × 30 s`) |
| `dead-bug` | Dead bug | Abdos · Dos | Répétitions (`3 × 12`) |

---

## Publier sur GitHub Pages

Le projet est 100 % statique (aucune étape de build, aucune dépendance).

1. Pousse la branche `main` sur le dépôt GitHub :
   ```bash
   git remote add origin https://github.com/Valouche-22/Nouvelle-Annee-Nouveau-Valentin.git
   git push -u origin main
   ```
2. Sur GitHub, ouvre **Settings → Pages** :
   - **Source** : `Deploy from a branch`
   - **Branch** : `main` · dossier `/ (root)`
   - Clique sur **Save**.
3. Au bout de 30 à 60 secondes, l'application est en ligne à l'adresse [https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/](https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/).
4. Sur téléphone (iOS Safari ou Android Chrome), ouvre le lien puis choisis **Ajouter à l'écran d'accueil**.

---

## Routine quotidienne de Muse (tous les matins à 6 h)

1. Récupérer le fichier `data/planning.json` sur la branche `main`.
2. Supprimer de `jours[]` toutes les dates strictement antérieures à la date du jour (`date < aujourd'hui`).
3. Vérifier que la journée d'aujourd'hui est à jour (emploi du temps universitaire, cours annulés ou déplacés, trajets bus, courses, séance de sport si `date >= 2027-01-07`, repas du soir).
4. Ajouter l'objet complet pour **demain** (`aujourd'hui + 1 jour`) afin que l'application ait toujours un jour d'avance.
5. Mettre à jour `misAJourLe` avec l'horodatage du matin.
6. Valider le JSON, puis committer et pousser `data/planning.json` sur `main` (GitHub Pages republie automatiquement en quelques secondes).

---

## Tests et aperçu local

Lancer un serveur local simple puis ouvrir l'application :

```bash
npx --yes serve .
```

Pour prévisualiser une date précise (par exemple les deux jours d'exemple avant le 4 janvier 2027), ajoute simplement `?date=2027-01-04` à l'URL.

Exécuter les tests automatisés (Node.js intégré, aucune dépendance) :

```bash
node --test
```
