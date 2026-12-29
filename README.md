# Mon programme — Rééquilibrage alimentaire

**Site publié (GitHub Pages) :**
https://valouche-22.github.io/Nouvelle-Annee-Nouveau-Valentin/

Application web personnelle (PWA statique hors-ligne, sans compte, sans backend, sans tracker) conçue d'abord pour téléphone autour d'une règle simple : **« Une journée. Un repas. Une liste de courses. »**

Elle accompagne le rééquilibrage alimentaire de Valentin (sécher, perdre environ 5 kg de gras, alimentation adaptée au sport pratiqué par ailleurs sur une application tierce). **L'application ne gère aucune séance ni aucun exercice de sport** : le sport n'apparaît que sous forme de simples créneaux **« Sport recommandé »** dans l'emploi du temps des jours concernés.

---

## Règles métier

- **Trois onglets uniquement** : `Aujourd'hui`, `Planning`, `Courses`. Aucun onglet `Sport`, `Repas`, `Recettes`, `Semaine` ni `Suivi`. Aucun logo.
- **Date en premier, en haut, une seule fois** sur `Aujourd'hui` et en tête du `Planning`, avec deep-links par ancre d'URL (`#aujourdhui`, `#planning/2027-01-07`, `#courses`, `#recette/2027-01-04`).
- **Jours jamais mélangés** : chaque journée affiche uniquement ce qui s'y passe, dans l'ordre des heures. Un jour sans créneau sport n'affiche aucun créneau.
- **Toujours organisé en semaines complètes** (lundi au dimanche) dans `Planning`, de façon permanente. Avant le lundi 4 janvier 2027, `Aujourd'hui` ouvre directement sur le lundi 4.
- **Repas du soir uniquement** : sans viande ni charcuterie, **poisson autorisé**, recettes simples et rapides (10–15 min), avec découvertes régulières (`"decouverte": true`). Aucun écran petit-déjeuner, déjeuner ni collation.
- **Vendredi soir et week-end chez les parents** : aucun dîner ni créneau sport par défaut ; état sobre sans texte de remplissage. Si Valentin reste à Arradon un week-end, il suffit de renseigner `repas` (et éventuellement `sportRecommande`) dans `data/planning.json`.
- **Courses toujours accessibles** dans leur onglet dédié `Courses`, avec produits précis (marque ou gamme, format, quantité, prix estimé, promotion optionnelle `promo`, image produit optionnelle `image`), priorité **U Premier Prix** puis **Marque U**. Les produits du petit-déjeuner (lait chocolaté, flocons, fruits — jamais de café ni de thé) figurent uniquement dans la liste de courses.
- **Retours vers Muse** : sous le repas d'`Aujourd'hui` et dans l'écran `Recette`, Valentin peut noter `J'ai aimé` / `Moyen` / `Pas aimé` + un commentaire optionnel en `localStorage`, puis l'envoyer à Muse en un appui (`navigator.share` sur téléphone, sinon copie presse-papiers), y compris en envoi groupé sans doublon.
- **Aucun transport affiché** : ni bus, ni arrêt, ni ligne.
- **Bilan de fin de mois** : pop-up affichée une seule fois par mois (dernier jour du mois ou 1er du suivant, dès fin janvier 2027) à partir des retours repas locaux (repas suivis, aimés/moyens/pas aimés, plats préférés, tendance estimée en fourchette).

---

## Palette et typographie

- **Aplats francs, aucun dégradé, palette verte signature restaurée** :
  - Fond crème chaud : `#F6F3EC` · Cartes : `#FFFFFF` · Bordures : `#E8E3D9`
  - Principal vert profond : `#1E5B45` (grande carte repas d'`Aujourd'hui`, navigation active, en-tête courses, actions principales, texte blanc)
  - Vert vif : `#2FA36B` (cases cochées, barre de progression sur `#DCE8DF`, accents de validation)
  - Énergie corail vif : `#FF6B4A` (bouton principal `Voir la recette →`, badge `Découverte`, texte `#232B26`)
  - Soleil jaune chaleureux : `#FFC53D` (repères horaires/culinaires, promos, texte `#232B26`)
  - Surface douce vert très clair : `#DCE8DF` (cartes repas du `Planning`, boutons secondaires texte `#1E5B45`)
  - Texte : `#232B26` / `#5A645D` · Danger : `#B83232`
- **Typographie auto-hébergée** (`assets/fonts/*.woff2`, fonctionnelle hors ligne) : **Manrope** et **DM Sans**.

---

## Format de `data/planning.json`

Toutes les données quotidiennes vivent dans `data/planning.json`, séparées du code.

### Champs racine

| Champ | Type | Description |
|---|---|---|
| `version` | nombre | Version du schéma (`8`) |
| `misAJourLe` | chaîne ISO | Horodatage de la dernière mise à jour par Muse |
| `debutApplication` | `YYYY-MM-DD` | Date d'entrée en vigueur (`2027-01-04`) |
| `coursesSemaine` | objet (optionnel) | Liste de courses globale de la semaine si elle n'est pas rattachée à un jour précis |
| `jours` | tableau | Les 7 journées de la semaine (lundi au dimanche) |

### Exemple complet — journée avec cours, créneau sport recommandé, courses et dîner

```json
{
  "date": "2027-01-14",
  "typeJour": "arradon",
  "cours": [
    { "debut": "09:00", "fin": "12:00", "titre": "Français (Orthographe)", "enseignant": "A. Billon" }
  ],
  "sportRecommande": {
    "debut": "18:30",
    "libelle": "Sport recommandé",
    "detail": "À partir de 18 h 30"
  },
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
  "repas": {
    "heure": "19:45",
    "nom": "Spaghetti au thon et sauce tomate",
    "description": "Spaghetti complets, thon au naturel et coulis de tomate.",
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
  "sportRecommande": null,
  "courses": null,
  "repas": null
}
```

---

## Format du texte de retour envoyé à Muse

Chaque retour enregistré génère une ligne courte (les retours en attente sont regroupés ligne par ligne, sans doublon) :

```text
Repas du mardi 5 janvier — Wraps au thon, fromage frais et crudités : j'ai aimé. Commentaire : Super frais
Repas du mercredi 6 janvier — Wraps chauds à l'omelette, fromage frais et crudités : moyen.
```

---

## Répartition des rôles et routine de Muse

Antigravity gère le code principal, l'architecture et le design. Muse gère ensuite au quotidien — sans toucher au code — les mises à jour dans `data/planning.json` :

1. Préparer chaque semaine complète à l'avance (les 7 journées du lundi au dimanche) puis ajuster au fil des jours lors de la routine de 6 h :
   - Cours réels sans inventer de salle, aucun transport.
   - Créneaux `sportRecommande` (environ 2 par semaine + 1 facultatif, le soir ou le matin, jamais le midi, rien le vendredi soir, rien chez les parents, pas avant une grosse évaluation).
   - Dîners 10–15 min sans viande (poisson autorisé) uniquement les soirs à Arradon, adaptés au sport, avec découvertes (`"decouverte": true`) et réutilisation des paquets ouverts.
   - Liste de courses unique pour la semaine (40–50 €, un grand sac, priorité **U Premier Prix** puis **Marque U**), incluant les produits du petit-déjeuner (sans café ni thé, lait chocolaté bienvenu), avec les champs optionnels `promo` et `image` (fiche Courses U ; si absente ou en erreur, la ligne reste propre sans trou).
2. Mettre à jour `misAJourLe` et pousser sur `main`. Le Service Worker `v8` ([sw.js](sw.js)) applique une stratégie `network-first` (`cache: 'no-store'`) sur `data/planning.json` afin d'afficher immédiatement la mise à jour du matin tout en conservant le fonctionnement hors-ligne.

---

## Tests et publication

```bash
node --test tests/logic.test.mjs
```

La publication sur GitHub Pages est automatique à chaque `git push origin main`.
