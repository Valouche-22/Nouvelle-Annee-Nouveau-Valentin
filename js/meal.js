import { formatTimeDisplay } from './date.js';
import { escapeHtml } from './ui.js';

export function renderMealSection(day, mealChecks = {}) {
  const repas = day?.repas;
  if (!repas || !repas.nom) {
    return '';
  }

  const metaItems = [];
  if (Number(repas.tempsPreparation) > 0) {
    metaItems.push(`<span>Préparation <strong class="tabular">${repas.tempsPreparation} min</strong></span>`);
  }
  if (Number(repas.tempsCuisson) > 0) {
    metaItems.push(`<span>Cuisson <strong class="tabular">${repas.tempsCuisson} min</strong></span>`);
  }
  if (Number(repas.proteines) > 0) {
    metaItems.push(
      `<span class="meal-meta-strong tabular">~${escapeHtml(String(repas.proteines))} g protéines</span>`
    );
  }

  const ingredients = Array.isArray(repas.ingredients) ? repas.ingredients : [];
  const ingredientsHtml =
    ingredients.length > 0
      ? `
        <h4 class="meal-block-title">Ingrédients · 1 personne</h4>
        <div class="ingredient-list">
          ${ingredients
            .map((ing, idx) => {
              const key = `ing-${idx}`;
              const used = Boolean(mealChecks[key]);
              const name = typeof ing === 'string' ? ing : ing.nom || '';
              const qty = typeof ing === 'object' ? ing.quantite || '' : '';
              return `
                <button
                  type="button"
                  class="ingredient-row ${used ? 'is-used' : ''}"
                  data-meal-ingredient="${escapeHtml(key)}"
                  data-meal-date="${escapeHtml(day.date)}"
                  aria-pressed="${used ? 'true' : 'false'}"
                >
                  <span class="ingredient-name">${escapeHtml(name)}</span>
                  ${qty ? `<span class="ingredient-qty tabular">${escapeHtml(qty)}</span>` : ''}
                </button>
              `;
            })
            .join('')}
        </div>
      `
      : '';

  const etapes = Array.isArray(repas.etapes) ? repas.etapes : [];
  const stepsHtml =
    etapes.length > 0
      ? `
        <h4 class="meal-block-title">Préparation</h4>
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

  return `
    <section id="section-repas" class="day-section" aria-labelledby="heading-repas">
      <div class="section-header">
        <h2 id="heading-repas" class="section-kicker">Repas du soir</h2>
        ${repas.heure ? `<span class="section-meta tabular">${escapeHtml(formatTimeDisplay(repas.heure))}</span>` : ''}
      </div>

      <h3 class="section-title">${escapeHtml(repas.nom)}</h3>

      ${metaItems.length > 0 ? `<div class="meal-meta-row">${metaItems.join('')}</div>` : ''}
      ${repas.note ? `<p class="section-note">${escapeHtml(repas.note)}</p>` : ''}

      ${ingredientsHtml}
      ${stepsHtml}
    </section>
  `;
}
