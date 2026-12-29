import { escapeHtml, ICONS } from './ui.js';

export function renderTimelineSection(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '';
  }

  const rows = items
    .map((item) => {
      const classes = ['timeline-item'];
      if (item.status === 'current') classes.push('is-current');
      else if (item.status === 'past') classes.push('is-past');

      let statusHtml = `<span class="timeline-tag">${escapeHtml(item.tag)}</span>`;
      if (item.status === 'current') {
        statusHtml = `<span class="timeline-badge timeline-badge--live"><span class="live-dot" aria-hidden="true"></span>En cours</span>`;
      } else if (item.status === 'next') {
        statusHtml = `<span class="timeline-badge timeline-badge--next">À suivre</span>`;
      } else if (item.done) {
        statusHtml = `<span class="timeline-badge timeline-badge--done">Terminée</span>`;
      }

      const actionHtml = item.actionLabel
        ? `<span class="timeline-action-cue">${escapeHtml(item.actionLabel)}${ICONS.chevronRight}</span>`
        : '';

      const content = `
        <div class="timeline-time tabular">
          <span class="timeline-start">${escapeHtml(item.debutDisplay || '—')}</span>
          ${item.finDisplay ? `<span class="timeline-end">${escapeHtml(item.finDisplay)}</span>` : ''}
        </div>
        <div class="timeline-body">
          <div class="timeline-title">${escapeHtml(item.titre)}</div>
          ${item.sub ? `<div class="timeline-sub">${escapeHtml(item.sub)}</div>` : ''}
        </div>
        <div class="timeline-right">
          ${statusHtml}
          ${actionHtml}
        </div>
      `;

      if (item.targetId) {
        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-kind="${escapeHtml(item.kind)}"
            data-scroll-to="${escapeHtml(item.targetId)}"
            aria-label="Aller à la section ${escapeHtml(item.tag)} : ${escapeHtml(item.titre)}"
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
        <h2 id="heading-timeline" class="section-kicker">Programme de la journée</h2>
      </div>
      <div class="timeline">
        ${rows}
      </div>
    </section>
  `;
}
