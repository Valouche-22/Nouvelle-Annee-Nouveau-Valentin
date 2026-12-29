import { filterExercises, STRENGTH_GROUPS } from './data.js';
import { renderActivePortraitVideo, renderYouTubeDemo } from './media.js';
import { escapeHtml, ICONS, normalizeSearch } from './ui.js';

const EQUIPMENT_OPTIONS = ['Tous', 'Studio', 'Poids du corps', 'Élastique', 'Haltères', 'Barre / Banc', 'Poulie'];
const LEVEL_OPTIONS = ['Tous', 'Débutant', 'Intermédiaire', 'Avancé'];
const TYPE_OPTIONS = ['Tous', 'Polyarticulaire', 'Isolation'];

function sheetClassForGroup(groupe) {
  const slug = normalizeSearch(groupe).replace(/[^a-z]/g, '');
  return `lib-poster-box--sheet-${slug || 'pectoraux'}`;
}

export function hasActiveLibraryFilters(filters) {
  return Boolean(
    (filters.query && filters.query.trim()) ||
      filters.group !== 'Tous' ||
      filters.equipment !== 'Tous' ||
      filters.level !== 'Tous' ||
      filters.moveType !== 'Tous' ||
      filters.onlyFavorites
  );
}

/**
 * Renders only the dynamic results grid & counter so typing in the search bar
 * never tears down the <input> or closes the mobile keyboard.
 */
export function renderLibraryResultsHtml(catalog, filters, favoritesSet) {
  const filtered = filterExercises(catalog.strengthList, {
    ...filters,
    favoritesSet,
  });

  const active = hasActiveLibraryFilters(filters);
  const countLabel = `${filtered.length} ${filtered.length > 1 ? 'exercices' : 'exercice'}`;

  const resetBtn = active
    ? `<button type="button" class="btn--ghost" data-lib-reset>Réinitialiser</button>`
    : '';

  if (filtered.length === 0) {
    return `
      <div class="lib-results-bar">
        <div class="lib-results-count tabular">0 exercice</div>
        ${resetBtn}
      </div>
      <div class="card--calm" style="text-align:center">
        <p class="card-title">Aucun exercice trouvé</p>
        <p class="card-lead">Essaie un autre mot-clé ou réinitialise les filtres.</p>
        <div style="margin-top:16px">
          <button type="button" class="btn btn--secondary btn--pill" data-lib-reset>
            Réinitialiser les filtres
          </button>
        </div>
      </div>
    `;
  }

  const cardsHtml = filtered
    .map((ex) => {
      const isFav = favoritesSet.has(ex.id);
      const mediaThumb = ex.poster
        ? `
          <div class="lib-poster-box">
            <img src="${escapeHtml(ex.poster)}" alt="${escapeHtml(ex.nom)}" loading="lazy" decoding="async" />
            <span class="lib-media-tag">Vidéo</span>
          </div>
        `
        : `
          <div class="lib-poster-box ${sheetClassForGroup(ex.groupe)}">
            ${ex.youtubeId ? '<span class="lib-media-tag lib-media-tag--yt">Vidéo YT</span>' : ''}
            <div class="lib-sheet-group">${escapeHtml(ex.groupe)}</div>
            <div class="lib-sheet-type">${escapeHtml(ex.typeMouvement)}</div>
          </div>
        `;

      return `
        <article class="lib-card">
          <button
            type="button"
            class="fav-btn"
            data-toggle-fav="${escapeHtml(ex.id)}"
            aria-pressed="${isFav ? 'true' : 'false'}"
            aria-label="${isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${escapeHtml(ex.nom)}"
          >
            <span class="fav-btn-inner">${isFav ? ICONS.starFilled : ICONS.star}</span>
          </button>

          <button
            type="button"
            class="lib-card-hit"
            data-preview-lib-exercise="${escapeHtml(ex.id)}"
          >
            ${mediaThumb}
            <div class="lib-card-body">
              <div class="lib-card-meta-row">
                <span class="lib-card-group">${escapeHtml(ex.groupe)}</span>
                <span class="lib-card-lvl">${escapeHtml(ex.niveau)}</span>
              </div>
              <div class="lib-card-name">${escapeHtml(ex.nom)}</div>
              <div class="lib-card-gear">${escapeHtml(ex.materiel)}</div>
            </div>
          </button>
        </article>
      `;
    })
    .join('');

  return `
    <div class="lib-results-bar">
      <div class="lib-results-count tabular">${escapeHtml(countLabel)}</div>
      ${resetBtn}
    </div>
    <div class="lib-grid">${cardsHtml}</div>
  `;
}

export function renderLibraryView(catalog, filters, favoritesSet) {
  const groups = ['Tous', ...STRENGTH_GROUPS];
  const favCount = favoritesSet.size;

  const groupChips = groups
    .map((g) => {
      const count = catalog.groupCounts[g] ?? 0;
      return `
        <button
          type="button"
          class="filter-chip"
          data-lib-filter="group"
          data-lib-value="${escapeHtml(g)}"
          aria-pressed="${filters.group === g ? 'true' : 'false'}"
        >
          <span>${escapeHtml(g)}</span>
          <span class="filter-chip-count tabular">${count}</span>
        </button>
      `;
    })
    .join('');

  const gearChips = EQUIPMENT_OPTIONS.map(
    (opt) => `
      <button
        type="button"
        class="filter-chip filter-chip--secondary"
        data-lib-filter="equipment"
        data-lib-value="${escapeHtml(opt)}"
        aria-pressed="${filters.equipment === opt ? 'true' : 'false'}"
      >
        ${escapeHtml(opt)}
      </button>
    `
  ).join('');

  const levelChips = LEVEL_OPTIONS.filter((l) => l !== 'Tous')
    .map(
      (opt) => `
        <button
          type="button"
          class="filter-chip filter-chip--secondary"
          data-lib-filter="level"
          data-lib-value="${escapeHtml(filters.level === opt ? 'Tous' : opt)}"
          aria-pressed="${filters.level === opt ? 'true' : 'false'}"
        >
          ${escapeHtml(opt)}
        </button>
      `
    )
    .join('');

  const typeChips = TYPE_OPTIONS.filter((t) => t !== 'Tous')
    .map(
      (opt) => `
        <button
          type="button"
          class="filter-chip filter-chip--secondary"
          data-lib-filter="moveType"
          data-lib-value="${escapeHtml(filters.moveType === opt ? 'Tous' : opt)}"
          aria-pressed="${filters.moveType === opt ? 'true' : 'false'}"
        >
          ${escapeHtml(opt)}
        </button>
      `
    )
    .join('');

  return `
    <div class="section-stack">
      <div class="search-box">
        <span class="search-icon">${ICONS.search}</span>
        <input
          id="lib-search-input"
          class="search-input"
          type="search"
          autocomplete="off"
          placeholder="Rechercher (ex : pompes, biceps, pecs, élastique…)"
          value="${escapeHtml(filters.query || '')}"
          aria-label="Rechercher un exercice par nom, synonyme ou muscle"
        />
        ${
          filters.query
            ? `<button type="button" class="search-clear" data-lib-clear-search aria-label="Effacer la recherche">${ICONS.close}</button>`
            : ''
        }
      </div>

      <div class="filter-section">
        <div class="filter-row filter-row--scroll" role="group" aria-label="Filtrer par groupe musculaire">
          ${groupChips}
        </div>
        <div class="filter-row filter-row--scroll" role="group" aria-label="Filtrer par matériel">
          <button
            type="button"
            class="filter-chip filter-chip--fav"
            data-lib-toggle-favs
            aria-pressed="${filters.onlyFavorites ? 'true' : 'false'}"
          >
            ${filters.onlyFavorites ? ICONS.starFilled : ICONS.star}
            <span>Favoris</span>
            <span class="filter-chip-count tabular">${favCount}</span>
          </button>
          ${gearChips}
        </div>
        <div class="filter-row filter-row--scroll" role="group" aria-label="Filtrer par niveau et type">
          ${levelChips}
          ${typeChips}
        </div>
      </div>

      <div id="lib-results-region" class="section-stack" style="gap:14px">
        ${renderLibraryResultsHtml(catalog, filters, favoritesSet)}
      </div>
    </div>
  `;
}

/**
 * Full Exercise Detail Modal (usable both from Médiathèque and from inside an active workout!).
 */
export function renderExerciseDetailModal(
  exercise,
  { isFavorite = false, allowReplaceInWorkout = false } = {}
) {
  if (!exercise) return '';

  const formatText =
    exercise.formatHabituel ||
    (exercise.type === 'duree'
      ? `${exercise.series || exercise.seriesDefaut || 1} × ${exercise.duree || exercise.dureeDefaut || 30} s`
      : `${exercise.series || exercise.seriesDefaut || 3} × ${exercise.fourchette || `${exercise.reps || exercise.repsDefaut || 10} rép.`}`);

  let mediaBlock = '';
  if (exercise.video) {
    mediaBlock = `<div class="modal-video-frame">${renderActivePortraitVideo(exercise)}</div>`;
  } else if (exercise.youtubeId) {
    mediaBlock = `<div style="margin-bottom:16px">${renderYouTubeDemo(exercise)}</div>`;
  }

  const consignes = Array.isArray(exercise.consignes) && exercise.consignes.length > 0
    ? exercise.consignes
    : [exercise.consigne].filter(Boolean);

  const cuesHtml = `<ul class="cue-list">${consignes
    .map((c) => `<li class="cue-item">${escapeHtml(c)}</li>`)
    .join('')}</ul>`;

  const errorHtml = exercise.erreurFrequente
    ? `<div class="error-callout"><strong>Erreur fréquente :</strong> ${escapeHtml(exercise.erreurFrequente)}</div>`
    : '';

  const secondaryText =
    Array.isArray(exercise.groupesSecondaires) && exercise.groupesSecondaires.length > 0
      ? exercise.groupesSecondaires.join(', ')
      : '';

  const reposSec = exercise.repos ?? exercise.reposDefaut ?? 0;

  return `
    <div class="modal-sheet" role="document" aria-labelledby="ex-modal-title">
      <div class="modal-head">
        <div>
          <h2 id="ex-modal-title" class="modal-title">${escapeHtml(exercise.nom)}</h2>
          <div class="modal-badges">
            <span class="pill pill--paprika">${escapeHtml(exercise.groupe)}</span>
            ${exercise.niveau ? `<span class="pill pill--orange">${escapeHtml(exercise.niveau)}</span>` : ''}
            ${exercise.typeMouvement ? `<span class="pill pill--blush">${escapeHtml(exercise.typeMouvement)}</span>` : ''}
          </div>
        </div>
        <button type="button" class="icon-btn" data-close-modal aria-label="Fermer la fiche">
          ${ICONS.close}
        </button>
      </div>

      ${mediaBlock}
      ${cuesHtml}
      ${errorHtml}

      <div class="meta-grid tabular">
        <div><strong>Format conseillé :</strong> ${escapeHtml(formatText)}${reposSec > 0 ? ` · Repos ${reposSec} s` : ''}</div>
        ${exercise.materiel ? `<div><strong>Matériel :</strong> ${escapeHtml(exercise.materiel)}</div>` : ''}
        ${secondaryText ? `<div><strong>Muscles secondaires :</strong> ${escapeHtml(secondaryText)}</div>` : ''}
      </div>

      <div class="modal-actions">
        ${
          allowReplaceInWorkout
            ? `<button type="button" class="btn btn--primary btn--full" data-modal-replace-workout="${escapeHtml(exercise.id)}">Remplacer dans la séance</button>`
            : ''
        }
        <button
          type="button"
          class="btn btn--secondary btn--full"
          data-modal-toggle-fav="${escapeHtml(exercise.id)}"
          aria-pressed="${isFavorite ? 'true' : 'false'}"
        >
          ${isFavorite ? ICONS.starFilled : ICONS.star}
          <span>${isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}</span>
        </button>
      </div>
    </div>
  `;
}
