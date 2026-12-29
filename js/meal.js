import { formatTimeDisplay } from './date.js';
import { escapeHtml } from './ui.js';

export function renderMealSection(day) {
  const repas = day?.repas;
  if (!repas || !repas.nom) {
    return '';
  }

  const pills = [];
  if (Number(repas.tempsPreparation) > 0) {
    pills.push(`<span class="tag-pill tabular">Prép. ${repas.tempsPreparation} min</span>`);
  }
  if (Number(repas.tempsCuisson) > 0) {
    pills.push(`<span class="tag-pill tabular">Cuisson ${repas.tempsCuisson} min</span>`);
  }
  if (Number(repas.calories) > 0) {
    pills.push(`<span class="tag-pill tabular">~${escapeHtml(String(repas.calories))} kcal (est.)</span>`);
  }
  if (Number(repas.proteines) > 0) {
    pills.push(
      `<span class="tag-pill tag-pill--teal tabular">~${escapeHtml(String(repas.proteines))} g protéines</span>`
    );
  }

  const ingredients = Array.isArray(repas.ingredients) ? repas.ingredients : [];
  const ingredientsHtml =
    ingredients.length > 0
      ? `
        <h4 class="meal-block-title">Ingrédients (1 personne)</h4>
        <ul class="ingredient-list">
          ${ingredients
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
            .join('')}
        </ul>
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
        <h2 id="heading-repas" class="section-kicker section-kicker--meal">Repas du soir</h2>
        ${repas.heure ? `<span class="section-meta tabular">${escapeHtml(formatTimeDisplay(repas.heure))}</span>` : ''}
      </div>

      <h3 class="section-title">${escapeHtml(repas.nom)}</h3>

      ${pills.length > 0 ? `<div class="meta-pills">${pills.join('')}</div>` : ''}
      ${repas.note ? `<p class="section-note">${escapeHtml(repas.note)}</p>` : ''}

      ${ingredientsHtml}
      ${stepsHtml}
    </section>
  `;
}
