import { computeGroceryTotals } from './data.js';
import { formatHourFr, formatPrice } from './date.js';
import { escapeHtml } from './ui.js';

/**
 * Contextual grocery checklist — rendered ONLY on days that have courses.
 * Displays exact product, brand/range, format, quantity, estimated price,
 * optional promo badge, and optional lazy product thumbnail (cleanly hidden on error).
 */
export function renderGroceriesSection(day, checkedMap, { confirmReset = false } = {}) {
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
    const rayon = article.rayon || 'Produits';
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
          const specParts = [item.marque, item.format, item.quantite].filter(Boolean);
          const thumbHtml =
            item.image && typeof item.image === 'string'
              ? `<img class="grocery-thumb" src="${escapeHtml(item.image)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />`
              : '';
          const promoHtml =
            item.promo && typeof item.promo === 'string'
              ? `<span class="grocery-promo">${escapeHtml(item.promo)}</span>`
              : '';

          return `
            <label class="grocery-row ${isChecked ? 'is-checked' : ''}" data-grocery-row="${escapeHtml(item.key)}">
              <input
                type="checkbox"
                data-grocery-toggle="${escapeHtml(item.key)}"
                data-grocery-date="${escapeHtml(day.date)}"
                ${isChecked ? 'checked' : ''}
              />
              ${thumbHtml}
              <span class="grocery-info">
                <span class="grocery-name-row">
                  <span class="grocery-name">${escapeHtml(item.nom)}</span>
                  ${promoHtml}
                </span>
                ${specParts.length ? `<span class="grocery-spec">${escapeHtml(specParts.join(' · '))}</span>` : ''}
              </span>
              <span class="grocery-price tabular">${escapeHtml(formatPrice(item.prix))}</span>
            </label>
          `;
        })
        .join('');
      return `${heading}${rows}`;
    })
    .join('');

  const resetControls = confirmReset
    ? `
      <span style="font-size:0.875rem;font-weight:700;color:var(--ink)">Tout décocher ?</span>
      <button type="button" class="btn--ghost" data-grocery-reset-cancel>Annuler</button>
      <button type="button" class="btn btn--danger btn--pill" data-grocery-reset-confirm="${escapeHtml(day.date)}">Confirmer</button>
    `
    : `
      <button
        type="button"
        class="btn--ghost"
        data-grocery-reset-ask="${escapeHtml(day.date)}"
        ${stats.articlesCoches === 0 ? 'disabled' : ''}
      >
        Tout décocher
      </button>
    `;

  return `
    <section id="section-courses" class="groceries-card scroll-anchor" aria-labelledby="heading-courses">
      <div class="groceries-banner">
        <div class="groceries-banner-top">
          <h2 id="heading-courses" class="groceries-title">Courses</h2>
          ${slotLabel ? `<span class="pill pill--yellow tabular">${escapeHtml(slotLabel)}</span>` : ''}
        </div>

        <div class="groceries-numbers">
          <div>
            <div class="groceries-num-lbl">Total estimé</div>
            <div class="groceries-num-val groceries-num-val--yellow tabular" data-grocery-total>${escapeHtml(formatPrice(stats.totalEstime))}</div>
          </div>
          <div>
            <div class="groceries-num-lbl">Dans le panier</div>
            <div class="groceries-num-val groceries-num-val--coral tabular" data-grocery-cart>${escapeHtml(formatPrice(stats.panierEstime))}</div>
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
        <div class="groceries-footer" data-grocery-footer>
          ${resetControls}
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
  const resetAskBtn = container.querySelector('[data-grocery-reset-ask]');

  if (cartEl) cartEl.textContent = formatPrice(stats.panierEstime);
  if (countEl) countEl.textContent = `${stats.articlesCoches} / ${stats.totalArticles}`;
  if (barEl) barEl.style.width = `${stats.progressPct}%`;
  if (resetAskBtn) resetAskBtn.disabled = stats.articlesCoches === 0;
}
