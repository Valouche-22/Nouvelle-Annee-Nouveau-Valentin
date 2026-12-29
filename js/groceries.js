import { computeGroceryTotals } from './data.js';
import { formatDayTitle, formatPrice, formatTimeDisplay } from './date.js';
import { escapeHtml } from './ui.js';

export function renderGroceriesSection(day, checkedMap, { showDayContext = false } = {}) {
  const courses = day?.courses;
  if (!courses || !Array.isArray(courses.articles) || courses.articles.length === 0) {
    return '';
  }

  const stats = computeGroceryTotals(courses, checkedMap);
  const slotLabel =
    courses.debut && courses.fin
      ? `${formatTimeDisplay(courses.debut)} – ${formatTimeDisplay(courses.fin)}`
      : courses.debut
        ? formatTimeDisplay(courses.debut)
        : '';
  const metaText = showDayContext
    ? [formatDayTitle(day.date), slotLabel].filter(Boolean).join(' · ')
    : slotLabel;

  const groups = [];
  const groupIndex = new Map();
  courses.articles.forEach((article, idx) => {
    const rayon = article.rayon || (article.basique ? 'Basiques — première semaine' : 'Produits');
    if (!groupIndex.has(rayon)) {
      groupIndex.set(rayon, groups.length);
      groups.push({ rayon, isBasic: Boolean(article.basique), items: [] });
    }
    groups[groupIndex.get(rayon)].items.push({
      ...article,
      key: article.id || `article-${idx}`,
    });
  });

  const listHtml = groups
    .map((group) => {
      const heading = `<div class="row-group-label ${group.isBasic ? 'row-group-label--basic' : ''}">${escapeHtml(group.rayon)}</div>`;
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
    <section id="section-courses" class="section-block" aria-labelledby="heading-courses">
      <h2 id="heading-courses" class="section-label">Courses</h2>
      <div class="card">
        <div class="card-head">
          <h3 class="card-title">${escapeHtml(courses.magasin || 'Super U Arradon')}</h3>
          ${metaText ? `<span class="card-meta tabular">${escapeHtml(metaText)}</span>` : ''}
        </div>
        ${courses.note ? `<p class="card-desc">${escapeHtml(courses.note)}</p>` : ''}

        <div class="grocery-totals">
          <div>
            <div class="grocery-total-lbl">Dans le panier</div>
            <div class="grocery-total-val tabular" data-grocery-cart>${escapeHtml(formatPrice(stats.panierEstime))}</div>
          </div>
          <div>
            <div class="grocery-total-lbl">Total estimé</div>
            <div class="grocery-total-val tabular" data-grocery-total>${escapeHtml(formatPrice(stats.totalEstime))}</div>
          </div>
          <div>
            <div class="grocery-total-lbl">Articles cochés</div>
            <div class="grocery-total-val tabular" data-grocery-count>${stats.articlesCoches} / ${stats.totalArticles}</div>
          </div>
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" data-grocery-progress style="width: ${stats.progressPct}%"></div>
        </div>

        <div>${listHtml}</div>

        <div class="grocery-footer">
          <span class="tabular">Budget cible : 40 à ${escapeHtml(String(stats.budgetMax))} € · 1 grand sac</span>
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
