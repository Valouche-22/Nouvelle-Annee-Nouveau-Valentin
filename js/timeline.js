import { escapeHtml } from './ui.js';

export function renderTimelineCard(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '';
  }

  const rows = items
    .map((item) => {
      const classes = ['timeline-row'];
      if (item.status === 'current') classes.push('is-current');
      else if (item.status === 'past') classes.push('is-past');

      const rightCue = item.actionLabel
        ? `<span class="timeline-cue">${escapeHtml(item.actionLabel)}</span>`
        : item.status === 'current'
          ? '<span class="timeline-cue">En cours</span>'
          : item.status === 'next'
            ? '<span class="timeline-cue">À suivre</span>'
            : '<span class="timeline-cue"></span>';

      const inner = `
        <div class="timeline-time tabular">
          <span class="timeline-start">${escapeHtml(item.debutDisplay || '—')}</span>
          ${item.finDisplay ? `<span class="timeline-end">${escapeHtml(item.finDisplay)}</span>` : ''}
        </div>
        <div class="timeline-body">
          <div class="timeline-title">${escapeHtml(item.titre)}</div>
          ${item.sub ? `<div class="timeline-sub">${escapeHtml(item.sub)}</div>` : ''}
        </div>
        ${rightCue}
      `;

      if (item.actionTarget) {
        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-scroll-to="${escapeHtml(item.actionTarget)}"
            data-fallback-tab="${escapeHtml(item.actionTab || '')}"
          >
            ${inner}
          </button>
        `;
      }

      return `<div class="${classes.join(' ')}">${inner}</div>`;
    })
    .join('');

  return `
    <section class="section-block" aria-labelledby="heading-timeline">
      <h2 id="heading-timeline" class="section-label">Chronologie</h2>
      <div class="card">
        <div class="row-list row-list--flush">
          ${rows}
        </div>
      </div>
    </section>
  `;
}
