import { formatTimeDisplay } from './date.js';
import { escapeHtml } from './ui.js';

export function renderMealSection(day, { compact = false } = {}) {
  const repas = day?.repas;
  if (!repas || !repas.nom) {
    return '';
  }

  const totalMin =
    (Number(repas.tempsPreparation) || 0) + (Number(repas.tempsCuisson) || 0);
  const statItems = [];
  if (Number(repas.tempsPreparation) > 0 && Number(repas.tempsCuisson) > 0) {
    statItems.push(`Prép. ${repas.tempsPreparation} min · Cuisson ${repas.tempsCuisson} min`);
  } else if (totalMin > 0) {
    statItems.push(`${totalMin} min`);
  }
  if (Number(repas.calories) > 0) {
    statItems.push(`~${repas.calories} kcal (estimation)`);
  }
  if (Number(repas.proteines) > 0) {
    statItems.push(`~${repas.proteines} g protéines`);
  }

  if (compact) {
    return `
      <section id="section-repas" class="section-block" aria-labelledby="heading-repas">
        <h2 id="heading-repas" class="section-label">Dîner</h2>
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">${escapeHtml(repas.nom)}</h3>
            ${repas.heure ? `<span class="card-meta tabular">${escapeHtml(formatTimeDisplay(repas.heure))}</span>` : ''}
          </div>
          <div class="meal-stats tabular">${statItems.map((s) => `<span>${escapeHtml(s)}</span>`).join('')}</div>
          ${repas.astuce ? `<div class="callout-tip">${escapeHtml(repas.astuce)}</div>` : ''}
          <div class="card-actions">
            <button type="button" class="btn btn--secondary btn--full" data-open-food-recipe>
              Voir la recette et les ingrédients →
            </button>
          </div>
        </div>
      </section>
    `;
  }

  const ingredients = Array.isArray(repas.ingredients) ? repas.ingredients : [];
  const ingredientsHtml =
    ingredients.length > 0
      ? `
        <h4 class="sub-heading">Ingrédients (1 personne)</h4>
        <ul class="row-list">
          ${ingredients
            .map((ing) => {
              const name = typeof ing === 'string' ? ing : ing.nom || '';
              const qty = typeof ing === 'object' ? ing.quantite || '' : '';
              return `
                <li class="ingredient-row">
                  <span>${escapeHtml(name)}</span>
                  ${qty ? `<span class="ingredient-qty tabular">${escapeHtml(qty)}</span>` : ''}
                </li>
              `;
            })
            .join('')}
        </ul>
      `
      : '';

  const etapes = Array.isArray(repas.etapes) ? repas.etapes : [];
  const stepsHtml =
    etapes.length > 0
      ? `
        <h4 class="sub-heading">Préparation</h4>
        <ol class="step-list">
          ${etapes
            .map(
              (step, idx) => `
                <li class="step-item">
                  <span class="step-num tabular" aria-hidden="true">${idx + 1}</span>
                  <p class="step-text">${escapeHtml(step)}</p>
                </li>
              `
            )
            .join('')}
        </ol>
      `
      : '';

  const astuceText = repas.astuce || repas.note || '';

  return `
    <section id="section-repas" class="section-block" aria-labelledby="heading-repas">
      <h2 id="heading-repas" class="section-label">Dîner</h2>
      <div class="card">
        <div class="card-head">
          <h3 class="card-title">${escapeHtml(repas.nom)}</h3>
          ${repas.heure ? `<span class="card-meta tabular">${escapeHtml(formatTimeDisplay(repas.heure))}</span>` : ''}
        </div>
        ${statItems.length > 0 ? `<div class="meal-stats tabular">${statItems.map((s) => `<span>${escapeHtml(s)}</span>`).join('')}</div>` : ''}
        ${astuceText ? `<div class="callout-tip">${escapeHtml(astuceText)}</div>` : ''}
        ${ingredientsHtml}
        ${stepsHtml}
      </div>
    </section>
  `;
}
