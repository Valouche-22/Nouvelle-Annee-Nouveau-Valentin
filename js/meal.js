import { formatHourFr } from './date.js';
import { renderFeedbackBlock } from './feedback.js';
import { escapeHtml } from './ui.js';

/**
 * Compact soft-green dinner summary card for Accueil (zero full-recipe duplication).
 */
export function renderHomeMealCard(day) {
  const repas = day?.repas;
  if (!repas || !repas.nom) return '';

  const totalMin =
    (Number(repas.tempsPreparation) || 0) + (Number(repas.tempsCuisson) || 0);

  return `
    <section class="home-meal-card" aria-labelledby="home-meal-title">
      <div class="hero-top" style="margin-bottom:10px">
        <div class="meal-hero-pills">
          <span class="pill pill--yellow">${repas.heure ? `Dîner · ${escapeHtml(formatHourFr(repas.heure))}` : 'Dîner'}</span>
          ${repas.decouverte ? '<span class="pill pill--coral">Découverte</span>' : ''}
        </div>
        ${totalMin > 0 ? `<span class="pill pill--white display-num">${totalMin} min</span>` : ''}
      </div>

      <h2 id="home-meal-title" class="card-title">${escapeHtml(repas.nom)}</h2>

      <div class="hero-actions" style="margin-top:14px">
        <button type="button" class="btn btn--primary btn--full" data-open-food-recipe>
          Voir la recette →
        </button>
      </div>
    </section>
  `;
}

/**
 * Full dinner detail inside Repas tab (Soft Green #DCE8DF hero + Yellow/Coral accents + Feedback).
 */
export function renderRepasDetail(day) {
  const repas = day?.repas;
  if (!repas || !repas.nom) return '';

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

  const feedbackHtml = renderFeedbackBlock({
    type: 'repas',
    date: day.date,
    titre: repas.nom,
  });

  return `
    <div class="section-stack scroll-anchor" id="section-repas">
      <section class="meal-hero" aria-labelledby="meal-hero-title">
        <div class="meal-hero-top">
          <div class="meal-hero-pills">
            ${repas.heure ? `<span class="pill pill--yellow tabular">${escapeHtml(formatHourFr(repas.heure))}</span>` : '<span class="pill pill--yellow">Dîner</span>'}
            ${repas.decouverte ? '<span class="pill pill--coral">Découverte</span>' : ''}
          </div>
          ${Number(repas.proteines) > 0 ? `<span class="pill pill--white tabular">~${repas.proteines} g protéines</span>` : ''}
        </div>
        <h2 id="meal-hero-title" class="meal-hero-title">${escapeHtml(repas.nom)}</h2>
        <div class="meal-hero-metrics">
          <div>
            <div class="meal-metric-big display-num">${totalMin} min</div>
            ${timeSub ? `<div class="meal-metric-sub">${escapeHtml(timeSub)}</div>` : ''}
          </div>
          ${estLine ? `<div class="meal-metric-sub tabular">${escapeHtml(estLine)}</div>` : ''}
        </div>
      </section>

      <section class="card">
        <h3 class="recipe-subhead">Ingrédients (1 personne)</h3>
        <ul>${ingredientsHtml}</ul>

        <h3 class="recipe-subhead recipe-subhead--steps">Préparation</h3>
        <ol class="step-list">${stepsHtml}</ol>
      </section>

      ${feedbackHtml}
    </div>
  `;
}
