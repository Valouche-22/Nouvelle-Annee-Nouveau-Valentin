# Nouvelle Année, Nouveau Valentin

> **Ouvrir l'application :** **[https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/](https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/)**

Carnet quotidien personnel de Valentin (L1 Licence professorat des écoles, studio à Arradon du lundi au vendredi, retour chez ses parents à Pordic le week-end) pour sa résolution 2027 : perdre environ 5 kg de gras et prendre du muscle (bras, pectoraux, abdos, dos en soutien).

---

## Règles de base de l'application

- **Dîner du soir uniquement** : aucun petit-déjeuner, aucun déjeuner, aucune collation. Les dîners sont **végétariens** (sans viande, sans charcuterie, sans poisson en première semaine), simples et rapides (**10 à 15 min maximum**).
- **Haut du corps et abdos uniquement** : pectoraux, bras, dos, épaules et abdos. **Aucun exercice de jambes**, nulle part.
- **Vendredi soir et week-end chez ses parents vides par défaut** : le vendredi, Valentin rentre à Pordic après les cours ; le samedi et le dimanche affichent un écran calme « Week-end à Pordic — rien à prévoir » (sauf exception explicite mise dans `data/planning.json` par Muse).
- **Aucune mention de transport** : pas de bus, d'arrêt, de ligne ni d'horaire de trajet.
- **Données séparées du code** : tout le planning vit dans [`data/planning.json`](data/planning.json), la bibliothèque d'exercices dans [`data/exercises.json`](data/exercises.json). Aucun backend, aucun compte, aucun tracker.
- **Récap mensuel automatique** : popup affichée uniquement le dernier jour du mois ou le 1er du mois suivant, une seule fois par mois, avec estimation prudente en fourchette (tenant compte du gain de masse musculaire possible).

---

## Format de `data/planning.json` (documentation pour Muse)

### Objet racine

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `version` | `number` | Oui | Version du format (`3`). |
| `misAJourLe` | `string` | Non | Horodatage ISO de la dernière mise à jour (`"2027-01-11T06:00:00+01:00"`). |
| `debutApplication` | `string` | Non | Date de début (`"2027-01-04"`). Avant cette date, l'accueil ouvre directement ce jour sans écran vide. |
| `finSemaineLancement` | `string` | Non | Fin de la navigation 7 jours temporaire (`"2027-01-10"`). |
| `sportDebut` | `string` | Non | Date à partir de laquelle les séances s'affichent (`"2027-01-07"`). |
| `objectif` | `string` | Non | Phrase courte affichée sobrement sur le jour de démarrage. |
| `jours` | `Array<Jour>` | **Oui** | Liste des journées (7 jours la première semaine, puis aujourd'hui + demain à partir du 11 janvier). |

### Objet `Jour` (`jours[]`)

Tout champ optionnel omis ou mis à `null` est ignoré proprement sans casser l'affichage ni créer de bloc vide.

| Champ | Type | Obligatoire | Description |
| --- | --- | --- | --- |
| `date` | `string` | **Oui** | Date locale au format strict `YYYY-MM-DD`. |
| `lieu` | `string` | Non | `"Arradon"` ou `"Pordic"`. |
| `typeJour` | `"arradon" \| "retour-parents" \| "chez-parents"` | Non | `"arradon"` par défaut ; `"retour-parents"` pour un vendredi de retour ; `"chez-parents"` pour un jour calme chez ses parents. |
| `noteJour` | `string` | Non | Mention sobre affichée sur un jour de retour ou chez ses parents. |
| `cours` | `Array<Cours>` | Non | `{ debut, fin?, titre, enseignant?, lieu?, type? }`. Ne jamais inventer de salle si inconnue. |
| `courses` | `Courses \| null` | Non | `{ debut, fin?, magasin, budgetMax?, note?, articles[] }`. Chaque article : `{ id, nom, quantite, prix, rayon, basique? }`. |
| `sport` | `Sport \| null` | Non | `{ debut, fin?, dureeEstimee, caloriesEstimees, titre, groupes[], effort?, note?, echauffement?, exercices[], retourAuCalme? }`. |
| `repas` | `Repas \| null` | Non | Dîner uniquement : `{ heure, nom, tempsPreparation, tempsCuisson, calories, proteines, astuce?, ingredients[], etapes[] }`. |

Chaque exercice de `sport.exercices[]` référence un `id` de [`data/exercises.json`](data/exercises.json) et peut préciser `series`, `reps` (ou `duree` en secondes), `fourchette`, `repos` (secondes) et `charge`.

---

## Exemples complets et valides pour Muse

### 1. Journée à Arradon avec cours, séance et dîner

```json
{
  "date": "2027-01-14",
  "lieu": "Arradon",
  "typeJour": "arradon",
  "cours": [
    { "debut": "09:00", "fin": "12:00", "titre": "Français (Orthographe)", "enseignant": "A. Billon" },
    { "debut": "13:30", "fin": "15:30", "titre": "Anglais", "enseignant": "C. Raveneau" }
  ],
  "courses": null,
  "sport": {
    "debut": "18:30",
    "dureeEstimee": 30,
    "caloriesEstimees": 150,
    "titre": "Dos, épaules et abdos",
    "groupes": ["Dos", "Épaules", "Abdos"],
    "effort": "Garde 1 à 2 répétitions en réserve avec une technique propre.",
    "echauffement": [{ "id": "echauffement-dos", "duree": 180, "repos": 20 }],
    "exercices": [
      { "id": "rowing-unilateral", "series": 3, "reps": 10, "fourchette": "10 à 12 / côté", "repos": 50, "charge": "Sac chargé" },
      { "id": "developpe-epaules", "series": 3, "reps": 10, "fourchette": "8 à 12 rép.", "repos": 60, "charge": "2 bouteilles 1,5 L" },
      { "id": "oiseau-buste-penche", "series": 2, "reps": 12, "fourchette": "12 à 15 rép.", "repos": 45 },
      { "id": "dead-bug", "series": 3, "reps": 8, "fourchette": "8 à 10 / côté", "repos": 45 }
    ],
    "retourAuCalme": [{ "id": "retour-calme", "duree": 120, "repos": 0 }]
  },
  "repas": {
    "heure": "19:45",
    "nom": "Semoule aux pois chiches, légumes poêlés et feta",
    "tempsPreparation": 4,
    "tempsCuisson": 10,
    "calories": 610,
    "proteines": 30,
    "astuce": "Un bol et une poêle, zéro vaisselle inutile.",
    "ingredients": [
      { "nom": "Semoule de blé moyenne", "quantite": "60 g" },
      { "nom": "Pois chiches cuits (égouttés)", "quantite": "160 g" },
      { "nom": "Poêlée de légumes surgelés", "quantite": "200 g" },
      { "nom": "Feta", "quantite": "80 g" }
    ],
    "etapes": [
      "Fais revenir légumes surgelés et pois chiches 8 min à la poêle avec 1 c. à café d'huile d'olive et du curry.",
      "Pendant que la poêle chauffe, fais gonfler la semoule 5 min dans un bol avec 100 ml d'eau bouillante couverte.",
      "Sers la poêlée sur la semoule avec la feta émiettée."
    ]
  }
}
```

### 2. Journée avec courses (Super U Arradon)

```json
{
  "date": "2027-01-11",
  "lieu": "Arradon",
  "typeJour": "arradon",
  "cours": [
    { "debut": "09:00", "fin": "12:00", "titre": "Français (Grammaire)", "enseignant": "E. Verre", "type": "CM" }
  ],
  "courses": {
    "debut": "14:30",
    "fin": "15:10",
    "magasin": "Super U Arradon",
    "budgetMax": 50,
    "note": "Dîners du lundi au jeudi, sans viande, tient dans un grand sac.",
    "articles": [
      { "id": "oeufs-6", "nom": "Œufs plein air", "quantite": "Boîte de 6", "prix": 2.3, "rayon": "Frais" },
      { "id": "feta-150", "nom": "Feta AOP", "quantite": "150 g", "prix": 2.45, "rayon": "Frais" }
    ]
  },
  "sport": null,
  "repas": {
    "heure": "19:30",
    "nom": "Omelette aux 3 œufs, salade et pain complet",
    "tempsPreparation": 4,
    "tempsCuisson": 6,
    "calories": 520,
    "proteines": 29,
    "ingredients": [
      { "nom": "Œufs", "quantite": "3 pièces" },
      { "nom": "Pain complet", "quantite": "2 tranches (~70 g)" },
      { "nom": "Salade verte", "quantite": "75 g" }
    ],
    "etapes": [
      "Bats les 3 œufs avec sel et poivre et cuis-les 5 min à la poêle.",
      "Pendant la cuisson, assaisonne la salade et sers avec le pain complet."
    ]
  }
}
```

### 3. Journée de repos à Arradon (cours + dîner, sans sport ni courses)

```json
{
  "date": "2027-01-12",
  "lieu": "Arradon",
  "typeJour": "arradon",
  "cours": [
    { "debut": "08:15", "fin": "09:45", "titre": "EPS", "enseignant": "E. Le Goff", "type": "CM" }
  ],
  "courses": null,
  "sport": null,
  "repas": {
    "heure": "19:30",
    "nom": "Wraps haricots rouges, crudités et fromage frais",
    "tempsPreparation": 8,
    "tempsCuisson": 2,
    "calories": 540,
    "proteines": 25,
    "ingredients": [
      { "nom": "Tortillas de blé", "quantite": "2 pièces" },
      { "nom": "Haricots rouges cuits", "quantite": "150 g" },
      { "nom": "Fromage frais nature", "quantite": "80 g" }
    ],
    "etapes": [
      "Réchauffe les haricots rouges 2 min avec un peu de curry.",
      "Tartine les tortillas de fromage frais, garnis et roule."
    ]
  }
}
```

### 4. Vendredi de retour à Pordic

```json
{
  "date": "2027-01-15",
  "lieu": "Arradon",
  "typeJour": "retour-parents",
  "noteJour": "Retour à Pordic après les cours — rien à prévoir ce soir.",
  "cours": [
    { "debut": "08:30", "fin": "10:00", "titre": "Mathématiques", "enseignant": "M. Piel", "type": "TD" }
  ],
  "courses": null,
  "sport": null,
  "repas": null
}
```

### 5. Journée chez ses parents (week-end à Pordic)

```json
{
  "date": "2027-01-16",
  "lieu": "Pordic",
  "typeJour": "chez-parents",
  "noteJour": "Week-end à Pordic — rien à prévoir.",
  "cours": [],
  "courses": null,
  "sport": null,
  "repas": null
}
```

---

## Routine quotidienne de Muse (6 h chaque matin)

### Bascule automatique après la première semaine

- Jusqu'au **dimanche 10 janvier 2027**, `isFirstWeekMode()` détecte que la date est `<= finSemaineLancement` (`2027-01-10`) et que `planning.json` contient la semaine : les boutons `Lun 4`…`Dim 10` et l'onglet `Semaine` s'affichent.
- Dès le **lundi 11 janvier 2027** (ou dès que `planning.json` ne contient plus que 2 jours), la navigation semaine et l'onglet `Semaine` disparaissent **automatiquement**, remplacés par un sélecteur simple **Aujourd'hui / Demain**. Aucun code à modifier.

### Ce que Muse fait chaque matin à 6 h

1. Lire `data/planning.json` sur la branche `main`.
2. Retirer de `jours[]` toutes les dates passées (`date < aujourd'hui`).
3. Vérifier la journée d'aujourd'hui (changements d'emploi du temps, fatigue ou changement de lieu annoncé par Valentin) et ajouter l'objet complet de **demain** (`aujourd'hui + 1 jour`) :
   - cours réels sans salle inventée, aucun transport ;
   - dîner végétarien rapide (10–15 min) avec `calories` et `proteines` arrondies (uniquement les soirs à Arradon) ;
   - 2 séances par semaine le soir à Arradon (jours non consécutifs, sans doublon de mouvement, sans jambes) ; vendredi soir et week-end à Pordic vides par défaut ;
   - courses Super U Arradon (40–50 € max, 1 grand sac, cohérence stricte avec les dîners, sans viande).
4. Actualiser `misAJourLe`, valider le JSON, puis committer et pousser `data/planning.json` sur `main`.

---

## Sources et licences des vidéos d'exercices

Toutes les vidéos locales sont encodées en MP4 H.264 (`<= 960 px`, 25 FPS, sans piste audio, `preload="none"`, **3,52 Mo au total**) et vérifiées visuellement en entier. Les exercices complémentaires utilisent le lecteur officiel `youtube-nocookie.com` chargé uniquement au clic.

| Exercice | Format | Source | Licence |
| --- | --- | --- | --- |
| `echauffement-epaules` | MP4 local (`0,26 Mo`) | Mixkit #52118 | Mixkit Stock Video Free License |
| `retour-calme` | MP4 local (`0,20 Mo`) | Mixkit #45761 | Mixkit Stock Video Free License |
| `pompes` | MP4 local (`0,33 Mo`) | Mixkit #50761 | Mixkit Stock Video Free License |
| `curls-biceps` | MP4 local (`0,63 Mo`) | Mixkit #1313 | Mixkit Stock Video Free License |
| `developpe-epaules` | MP4 local (`0,47 Mo`) | Mixkit #42899 | Mixkit Stock Video Free License |
| `gainage` | MP4 local (`0,41 Mo`) | Mixkit #36813 | Mixkit Stock Video Free License |
| `crunchs` | MP4 local (`0,40 Mo`) | Mixkit #4591 | Mixkit Stock Video Free License |
| `bird-dog` / `echauffement-dos` | MP4 local (`0,67 Mo`) | Mixkit #5574 | Mixkit Stock Video Free License |
| `superman` | MP4 local (`0,15 Mo`) | Wikimedia Commons — US CDC (`Muscle Strengthening at Home - Superman.webm`) | Domaine public (US HHS/CDC) |
| `dips-chaise` | Embed YouTube officiel (`0326dy_-CzM`) | LIVESTRONG — *How to Do Triceps Bench Dips* | Lecteur officiel YouTube |
| `rowing-unilateral` | Embed YouTube officiel (`pYcpY20QaE8`) | ScottHermanFitness — *Dumbbell Bent-Over Row (Single-Arm)* | Lecteur officiel YouTube |
| `oiseau-buste-penche` | Embed YouTube officiel (`ttvfGg9d76c`) | ScottHermanFitness — *Dumbbell Bent-Over Raise* | Lecteur officiel YouTube |
| `elevations-laterales` | Embed YouTube officiel (`XPPfnSEATJA`) | NASM — *How to do a Dumbbell Lateral Raise* | Lecteur officiel YouTube |
| `dead-bug` | Embed YouTube officiel (`g_BYB0R-4Ws`) | Children's Hospital Colorado — *Core Exercise: Dead Bug* | Lecteur officiel YouTube |

---

## Tests locaux, publication et cache

- **Tests automatisés (Node.js intégré)** :
  ```bash
  node --test
  ```
- **Publication** : site 100 % statique servi directement depuis la branche `main` sur GitHub Pages (aucune étape de build).
- **Cache du Service Worker (`sw.js`)** : `data/planning.json` et `data/exercises.json` utilisent une stratégie **réseau d'abord (`network-first`, `cache: 'no-store'`)** avec repli sur le cache hors ligne. Ainsi, dès que Muse pousse le planning du matin à 6 h, le nouveau planning s'affiche immédiatement au chargement avec réseau. En cas de mise à jour du code de l'interface, incrémenter le suffixe `v3` dans `sw.js`.
