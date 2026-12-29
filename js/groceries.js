import { computeGroceryTotals } from './data.js';
import { formatPrice, formatTimeDisplay } from './date.js';
import { escapeHtml } from './ui.js';

export function renderGroceriesSection(day, checkedMap) {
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

  const locationParts = [courses.magasin, courses.arret].filter(Boolean).join(' · ');

  // Group by rayon while preserving order of appearance
  const groups = [];
  const groupIndex = new Map();
  courses.articles.forEach((article, idx) => {
    const rayon = article.rayon || '';
    if (!groupIndex.has(rayon)) {
      groupIndex.set(rayon, groups.length);
      groups.push({ rayon, items: [] });
    }
    groups[groupIndex.get(rayon)].items.push({
      ...article,
      key: article.id || `article-${idx}`,
    });
  });

  const showGroupHeadings = groups.some((g) => g.rayon);

  const listHtml = groups
    .map((group) => {
      const heading =
        showGroupHeadings && group.rayon
          ? `<div class="grocery-group-label">${escapeHtml(group.rayon)}</div>`
          : '';
      const rows = group.items
        .map((item) => {
          const isChecked = Boolean(checkedMap[item.key]);
          return `
            <label class="grocery-item ${isChecked ? 'is-checked' : ''}" data-grocery-row="${escapeHtml(item.key)}">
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
    <section id="section-courses" class="day-section" aria-labelledby="heading-courses">
      <div class="section-header">
        <h2 id="heading-courses" class="section-kicker">Courses</h2>
        ${slotLabel ? `<span class="section-meta tabular">${escapeHtml(slotLabel)}</span>` : ''}
      </div>

      ${locationParts ? `<h3 class="section-title">${escapeHtml(locationParts)}</h3>` : ''}
      ${courses.note ? `<p class="section-note">${escapeHtml(courses.note)}</p>` : ''}

      <div class="grocery-summary">
        <div>
          <div class="grocery-stat-label">Dans le panier</div>
          <div class="grocery-stat-value tabular" data-grocery-cart>${escapeHtml(formatPrice(stats.panierEstime))}</div>
        </div>
        <div>
          <div class="grocery-stat-label">Total estimé</div>
          <div class="grocery-stat-value tabular ${stats.estAuDessusBudget ? 'is-over' : ''}" data-grocery-total>
            ${escapeHtml(formatPrice(stats.totalEstime))}
          </div>
        </div>
        <div>
          <div class="grocery-stat-label">Articles</div>
          <div class="grocery-stat-value tabular" data-grocery-count>
            ${stats.articlesCoches} / ${stats.totalArticles}
          </div>
        </div>
      </div>

      <div class="progress-track" aria-hidden="true">
        <div class="progress-fill" data-grocery-progress style="width: ${stats.progressPct}%"></div>
      </div>

      <div class="grocery-list">
        ${listHtml}
      </div>

      <div class="grocery-footer">
        <span class="tabular">Budget cible : max ${escapeHtml(String(stats.budgetMax))} € · 1 grand sac</span>
        <button
          type="button"
          class="btn--ghost"
          data-grocery-reset="${escapeHtml(day.date)}"
          ${stats.articlesCoches === 0 ? 'disabled' : ''}
        >
          Tout décocher
        </button>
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
