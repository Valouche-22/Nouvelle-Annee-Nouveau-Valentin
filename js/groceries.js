import { computeGroceryTotals } from './data.js';
import { formatHourFr, formatPrice } from './date.js';
import { escapeHtml } from './ui.js';

/**
 * Contextual grocery checklist — rendered ONLY on days that have courses.
 */
export function renderGroceriesSection(day, checkedMap) {
  const courses = day?.courses;
  if (!courses || !Array.isArray(courses.articles) || courses.articles.length === 0) {
    return '';
  }

  const stats = computeGroceryTotals(courses, checkedMap);
  const slotLabel =
    courses.debut && courses.fin
      ? `${formatHourFr(courses.debut)} – ${formatHourFr(courses.fin)}`
      : courses.debut
        ? formatHourFr(courses.debut)
        : '';

  const groups = [];
  const groupIndex = new Map();
  courses.articles.forEach((article, idx) => {
    const rayon = article.rayon || (article.basique ? 'Basiques' : 'Produits');
    if (!groupIndex.has(rayon)) {
      groupIndex.set(rayon, groups.length);
      groups.push({ rayon, items: [] });
    }
    groups[groupIndex.get(rayon)].items.push({
      ...article,
      key: article.id || `article-${idx}`,
    });
  });

  const listHtml = groups
    .map((group) => {
      const heading = `<div class="rayon-label">${escapeHtml(group.rayon)}</div>`;
      const rows = group.items
        .map((item) => {
          const isChecked = Boolean(checkedMap[item.key]);
          return `
            <label class="grocery-row ${isChecked ? 'is-checked' : ''}" data-grocery-row="${escapeHtml(item.key)}">
              <input
                type="checkbox"
                data-grocery-toggle="${escapeHtml(item.key)}"
                data-grocery-date="${escapeHtml(day.date)}"
                ${isChecked ? 'checked' : ''}
              />
              <span class="grocery-info">
                <span class="grocery-name">${escapeHtml(item.nom)}</span>
                ${item.quantite ? `<span class="grocery-qty">${escapeHtml(item.quantite)}</span>` : ''}
              </span>
              <span class="grocery-price tabular">${escapeHtml(formatPrice(item.prix))}</span>
            </label>
          `;
        })
        .join('');
      return `${heading}${rows}`;
    })
    .join('');

  return `
    <section id="section-courses" class="groceries-card" aria-labelledby="heading-courses">
      <div class="groceries-banner">
        <div class="groceries-banner-top">
          <h2 id="heading-courses" class="groceries-store">${escapeHtml(courses.magasin || 'Super U Arradon')}</h2>
          ${slotLabel ? `<span class="pill pill--yellow tabular">${escapeHtml(slotLabel)}</span>` : ''}
        </div>

        <div class="groceries-numbers">
          <div>
            <div class="groceries-num-lbl">Total estimé</div>
            <div class="groceries-num-val groceries-num-val--yellow tabular" data-grocery-total>${escapeHtml(formatPrice(stats.totalEstime))}</div>
          </div>
          <div>
            <div class="groceries-num-lbl">Dans le panier</div>
            <div class="groceries-num-val groceries-num-val--vivid tabular" data-grocery-cart>${escapeHtml(formatPrice(stats.panierEstime))}</div>
          </div>
          <div>
            <div class="groceries-num-lbl">Cochés</div>
            <div class="groceries-num-val tabular" data-grocery-count>${stats.articlesCoches} / ${stats.totalArticles}</div>
          </div>
        </div>

        <div class="groceries-progress-track" aria-hidden="true">
          <div class="groceries-progress-fill" data-grocery-progress style="width: ${stats.progressPct}%"></div>
        </div>
      </div>

      <div class="groceries-body">
        ${listHtml}

        <div class="groceries-footer">
          <span class="tabular">40 à ${escapeHtml(String(stats.budgetMax))} € max · 1 grand sac</span>
          <button
            type="button"
            class="btn--ghost"
            data-grocery-reset="${escapeHtml(day.date)}"
            ${stats.articlesCoches === 0 ? 'disabled' : ''}
          >
            Tout décocher
          </button>
        </div>
      </div>
    </section>
  `;
}

export function updateGroceriesSummaryUI(container, courses, checkedMap) {
  const stats = computeGroceryTotals(courses, checkedMap);
  const cartEl = container.querySelector('[data-grocery-cart]');
  const countEl = container.querySelector('[data-grocery-count]');
  const barEl = container.querySelector('[data-grocery-progress]');
  const resetBtn = container.querySelector('[data-grocery-reset]');

  if (cartEl) cartEl.textContent = formatPrice(stats.panierEstime);
  if (countEl) countEl.textContent = `${stats.articlesCoches} / ${stats.totalArticles}`;
  if (barEl) barEl.style.width = `${stats.progressPct}%`;
  if (resetBtn) resetBtn.disabled = stats.articlesCoches === 0;
}
