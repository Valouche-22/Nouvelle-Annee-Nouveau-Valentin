import { escapeHtml } from './ui.js';

export function renderTimelineSection(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '';
  }

  const rows = items
    .map((item) => {
      const classes = ['timeline-item'];
      if (item.status === 'current') classes.push('is-current');
      else if (item.status === 'next') classes.push('is-next');
      else if (item.status === 'past') classes.push('is-past');

      let badgeHtml = `<span class="timeline-badge timeline-badge--tag">${escapeHtml(item.tag)}</span>`;
      if (item.status === 'current') {
        badgeHtml = `<span class="timeline-badge timeline-badge--live"><span class="live-dot" aria-hidden="true"></span>En cours</span>`;
      } else if (item.status === 'next') {
        badgeHtml = `<span class="timeline-badge timeline-badge--next">À suivre</span>`;
      } else if (item.done) {
        badgeHtml = `<span class="timeline-badge timeline-badge--done">Terminé</span>`;
      }

      const content = `
        <div class="timeline-time tabular">
          <span class="timeline-start">${escapeHtml(item.debutDisplay || '—')}</span>
          ${item.finDisplay ? `<span class="timeline-end">${escapeHtml(item.finDisplay)}</span>` : ''}
        </div>
        <div class="timeline-body">
          <div class="timeline-top">
            <span class="timeline-title">${escapeHtml(item.titre)}</span>
            ${badgeHtml}
          </div>
          ${item.sub ? `<div class="timeline-sub">${escapeHtml(item.sub)}</div>` : ''}
        </div>
      `;

      if (item.targetId) {
        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-kind="${escapeHtml(item.kind)}"
            data-scroll-to="${escapeHtml(item.targetId)}"
          >
            ${content}
          </button>
        `;
      }

      return `
        <div class="${classes.join(' ')}" data-kind="${escapeHtml(item.kind)}">
          ${content}
        </div>
      `;
    })
    .join('');

  return `
    <section class="day-section" aria-labelledby="heading-timeline">
      <div class="section-header">
        <h2 id="heading-timeline" class="section-kicker">Chronologie</h2>
      </div>
      <div class="timeline">
        ${rows}
      </div>
    </section>
  `;
}
