import { formatDayTitle, formatHourFr } from './date.js';
import { renderMealFeedbackBlock } from './feedback.js';
import { escapeHtml, ICONS } from './ui.js';

function getMealSummaryText(repas) {
  if (repas.description) return repas.description;
  const ings = Array.isArray(repas.ingredients) ? repas.ingredients : [];
  const names = ings
    .slice(0, 4)
    .map((i) => (typeof i === 'string' ? i : i.nom))
    .filter(Boolean);
  return names.join(', ');
}

/**
 * Central Deep Green Hero Dinner Card for "Aujourd'hui" — bold, flashy, clear in 3 seconds.
 */
export function renderTodayMealHero(day) {
  const repas = day?.repas;
  if (!repas || !repas.nom) return '';

  const totalMin =
    (Number(repas.tempsPreparation) || 0) + (Number(repas.tempsCuisson) || 0);
  const summary = getMealSummaryText(repas);

  const estParts = [];
  if (Number(repas.calories) > 0) estParts.push(`~${repas.calories} kcal`);
  if (Number(repas.proteines) > 0) estParts.push(`~${repas.proteines} g protéines`);
  const estLine = estParts.length > 0 ? `${estParts.join(' · ')} (estimation)` : '';

  return `
    <section class="hero-card" aria-labelledby="today-meal-title">
      <div class="hero-top">
        <div class="meal-hero-pills">
          <span class="pill pill--yellow tabular">${repas.heure ? `Dîner · ${escapeHtml(formatHourFr(repas.heure))}` : 'Dîner'}</span>
          ${repas.decouverte ? '<span class="pill pill--coral">Découverte</span>' : ''}
        </div>
        ${totalMin > 0 ? `<span class="pill pill--on-green display-num">${totalMin} min</span>` : ''}
      </div>

      <h2 id="today-meal-title" class="hero-heading">${escapeHtml(repas.nom)}</h2>
      ${summary ? `<p class="hero-meta">${escapeHtml(summary)}</p>` : ''}
      ${estLine ? `<div class="hero-meta tabular" style="opacity:0.86;margin-top:8px">${escapeHtml(estLine)}</div>` : ''}

      <div class="hero-actions">
        <button type="button" class="btn btn--coral btn--full" data-open-recipe="${escapeHtml(day.date)}">
          Voir la recette →
        </button>
      </div>
    </section>
  `;
}

/**
 * Compact Soft Green Dinner Summary Card for "Planning" (never duplicates the full recipe).
 */
export function renderPlanningMealCard(day) {
  const repas = day?.repas;
  if (!repas || !repas.nom) return '';

  const totalMin =
    (Number(repas.tempsPreparation) || 0) + (Number(repas.tempsCuisson) || 0);
  const summary = getMealSummaryText(repas);

  const estParts = [];
  if (Number(repas.calories) > 0) estParts.push(`~${repas.calories} kcal`);
  if (Number(repas.proteines) > 0) estParts.push(`~${repas.proteines} g protéines`);
  const estLine = estParts.length > 0 ? `${estParts.join(' · ')} (estimation)` : '';

  return `
    <section class="home-meal-card" aria-labelledby="planning-meal-title">
      <div class="hero-top" style="margin-bottom:10px">
        <div class="meal-hero-pills">
          <span class="pill pill--yellow tabular">${repas.heure ? `Dîner · ${escapeHtml(formatHourFr(repas.heure))}` : 'Dîner'}</span>
          ${repas.decouverte ? '<span class="pill pill--coral">Découverte</span>' : ''}
        </div>
        ${totalMin > 0 ? `<span class="pill pill--white display-num">${totalMin} min</span>` : ''}
      </div>

      <h2 id="planning-meal-title" class="card-title">${escapeHtml(repas.nom)}</h2>
      ${summary ? `<p class="card-lead">${escapeHtml(summary)}</p>` : ''}
      ${estLine ? `<p class="card-lead tabular" style="font-size:0.8125rem;margin-top:6px">${escapeHtml(estLine)}</p>` : ''}

      <div class="hero-actions" style="margin-top:14px">
        <button type="button" class="btn btn--primary btn--full" data-open-recipe="${escapeHtml(day.date)}">
          Voir la recette →
        </button>
      </div>
    </section>
  `;
}

/**
 * Secondary Full Recipe Screen (opened from "Voir la recette" on Aujourd'hui or Planning).
 */
export function renderRecipeScreen(day, { backLabel = 'Retour' } = {}) {
  const repas = day?.repas;
  if (!repas || !repas.nom) {
    return `
      <div class="recipe-back-row">
        <button type="button" class="btn btn--secondary btn--pill" data-close-recipe>
          ${ICONS.prev} ${escapeHtml(backLabel)}
        </button>
      </div>
      <div class="card--calm">
        <p class="card-title">Recette indisponible</p>
        <p class="card-lead">Aucun dîner prévu pour ce jour.</p>
      </div>
    `;
  }

  const prep = Number(repas.tempsPreparation) || 0;
  const cook = Number(repas.tempsCuisson) || 0;
  const totalMin = prep + cook;

  const timeSub =
    prep > 0 && cook > 0
      ? `Prép. ${prep} min · Cuisson ${cook} min`
      : prep > 0
        ? 'Sans cuisson'
        : '';

  const estParts = [];
  if (Number(repas.calories) > 0) estParts.push(`~${repas.calories} kcal`);
  if (Number(repas.proteines) > 0) estParts.push(`~${repas.proteines} g protéines`);
  const estLine = estParts.length > 0 ? `${estParts.join(' · ')} (estimation)` : '';

  const ingredients = Array.isArray(repas.ingredients) ? repas.ingredients : [];
  const ingredientsHtml = ingredients
    .map((ing) => {
      const name = typeof ing === 'string' ? ing : ing.nom || '';
      const qty = typeof ing === 'object' ? ing.quantite || '' : '';
      return `
        <li class="ingredient-row">
          <span class="ingredient-name">${escapeHtml(name)}</span>
          ${qty ? `<span class="ingredient-qty tabular">${escapeHtml(qty)}</span>` : ''}
        </li>
      `;
    })
    .join('');

  const etapes = Array.isArray(repas.etapes) ? repas.etapes : [];
  const stepsHtml = etapes
    .map(
      (step, idx) => `
        <li class="step-item">
          <span class="step-num tabular" aria-hidden="true">${idx + 1}</span>
          <p class="step-text">${escapeHtml(step)}</p>
        </li>
      `
    )
    .join('');

  return `
    <div class="section-stack" id="section-recette">
      <div class="recipe-back-row">
        <button type="button" class="btn btn--secondary btn--pill" data-close-recipe>
          ${ICONS.prev} ${escapeHtml(backLabel)}
        </button>
        <span class="recipe-date-label">${escapeHtml(formatDayTitle(day.date))}</span>
      </div>

      <section class="meal-hero" aria-labelledby="recipe-hero-title">
        <div class="meal-hero-top">
          <div class="meal-hero-pills">
            ${repas.heure ? `<span class="pill pill--yellow tabular">${escapeHtml(formatHourFr(repas.heure))}</span>` : '<span class="pill pill--yellow">Dîner</span>'}
            ${repas.decouverte ? '<span class="pill pill--coral">Découverte</span>' : ''}
          </div>
          ${Number(repas.proteines) > 0 ? `<span class="pill pill--white tabular">~${repas.proteines} g protéines</span>` : ''}
        </div>
        <h1 id="recipe-hero-title" class="meal-hero-title">${escapeHtml(repas.nom)}</h1>
        <div class="meal-hero-metrics">
          <div>
            <div class="meal-metric-big display-num">${totalMin} min</div>
            ${timeSub ? `<div class="meal-metric-sub">${escapeHtml(timeSub)}</div>` : ''}
          </div>
          ${estLine ? `<div class="meal-metric-sub tabular">${escapeHtml(estLine)}</div>` : ''}
        </div>
      </section>

      <section class="card">
        <h2 class="recipe-subhead">Ingrédients (1 personne)</h2>
        <ul>${ingredientsHtml}</ul>

        <h2 class="recipe-subhead recipe-subhead--steps">Préparation</h2>
        <ol class="step-list">${stepsHtml}</ol>
      </section>

      ${renderMealFeedbackBlock({ date: day.date, titre: repas.nom })}
    </div>
  `;
}
