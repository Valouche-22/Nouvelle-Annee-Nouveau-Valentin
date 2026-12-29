import { formatHourFr } from './date.js';
import { escapeHtml } from './ui.js';

function getMainIngredientsLine(repas) {
  const list = Array.isArray(repas?.ingredients) ? repas.ingredients : [];
  return list
    .slice(0, 4)
    .map((ing) => (typeof ing === 'string' ? ing : ing.nom || ''))
    .filter(Boolean)
    .join(' · ');
}

/**
 * Concise dinner preview card for Accueil (Soft Mint surface, zero full-recipe duplication).
 */
export function renderHomeMealCard(day) {
  const repas = day?.repas;
  if (!repas || !repas.nom) return '';

  const totalMin =
    (Number(repas.tempsPreparation) || 0) + (Number(repas.tempsCuisson) || 0);
  const mainLine = getMainIngredientsLine(repas);

  return `
    <section class="card--mint" aria-labelledby="home-meal-title">
      <div class="hero-top" style="margin-bottom:10px">
        <span class="pill pill--green">Repas du soir</span>
        ${repas.heure ? `<span class="pill pill--yellow tabular">${escapeHtml(formatHourFr(repas.heure))}</span>` : ''}
      </div>

      <div class="meal-preview-head">
        <h2 id="home-meal-title" class="card-title">${escapeHtml(repas.nom)}</h2>
        ${totalMin > 0 ? `<div class="meal-big-min display-num">${totalMin} min</div>` : ''}
      </div>

      ${mainLine ? `<p class="meal-preview-ingredients">${escapeHtml(mainLine)}</p>` : ''}

      <div class="meal-preview-foot">
        <button type="button" class="btn btn--white btn--full" data-open-food-recipe>
          Voir la recette →
        </button>
      </div>
    </section>
  `;
}

/**
 * Full dinner view inside Repas tab (no date/place repetition, calories shown ONCE discreetly).
 */
export function renderRepasDetail(day) {
  const repas = day?.repas;
  if (!repas || !repas.nom) return '';

  const prep = Number(repas.tempsPreparation) || 0;
  const cook = Number(repas.tempsCuisson) || 0;
  const totalMin = prep + cook;

  const timeDetail =
    prep > 0 && cook > 0
      ? `Prép. ${prep} min · Cuisson ${cook} min`
      : prep > 0
        ? `Sans cuisson · Prép. ${prep} min`
        : `${totalMin} min`;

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
    <div class="section-stack" id="section-repas">
      <section class="meal-hero" aria-labelledby="meal-hero-title">
        <div class="meal-hero-top">
          <span class="pill pill--green">Repas du soir</span>
          ${repas.heure ? `<span class="pill pill--yellow tabular">${escapeHtml(formatHourFr(repas.heure))}</span>` : ''}
        </div>
        <h1 id="meal-hero-title" class="meal-hero-title">${escapeHtml(repas.nom)}</h1>
        <div class="meal-hero-metrics">
          <div>
            <div class="meal-metric-big display-num">${totalMin} min</div>
            <div class="meal-metric-sub">${escapeHtml(timeDetail)}</div>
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
    </div>
  `;
}
