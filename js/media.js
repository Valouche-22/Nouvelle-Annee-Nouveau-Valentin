import { escapeHtml, ICONS } from './ui.js';

/**
 * Renders real exercise demonstration media (local optimized H.264 MP4 or
 * click-to-load official privacy-enhanced YouTube embed, or fallback photo).
 * Never autoplays; always uses preload="none" and crisp 16:9 poster.
 */
export function renderExerciseMedia(exercise, { loop = false, showSource = false } = {}) {
  if (!exercise) return '';
  const nom = exercise.nom || 'Exercice';
  const posterAttr = exercise.poster ? ` poster="${escapeHtml(exercise.poster)}"` : '';
  const caption =
    showSource && exercise.videoSource
      ? `<p class="video-caption">Source : ${escapeHtml(exercise.videoSource)}</p>`
      : '';

  if (exercise.video) {
    return `
      <div class="video-box">
        <video
          src="${escapeHtml(exercise.video)}"${posterAttr}
          controls
          playsinline
          preload="none"
          muted
          ${loop ? 'loop' : ''}
          aria-label="Vidéo de démonstration : ${escapeHtml(nom)}"
        ></video>
      </div>
      ${caption}
    `;
  }

  if (exercise.youtubeId) {
    const posterImg = exercise.poster
      ? `<img src="${escapeHtml(exercise.poster)}" alt="Aperçu vidéo : ${escapeHtml(nom)}" loading="lazy" />`
      : '';
    return `
      <div class="video-box" data-yt-container>
        <button
          type="button"
          class="yt-poster-btn"
          data-load-youtube="${escapeHtml(exercise.youtubeId)}"
          data-yt-title="${escapeHtml(nom)}"
          aria-label="Charger la vidéo YouTube de démonstration : ${escapeHtml(nom)}"
        >
          ${posterImg}
          <span class="yt-poster-overlay">
            <span class="yt-play-circle" aria-hidden="true">${ICONS.play}</span>
            <span class="yt-poster-label">Lire la démonstration (YouTube)</span>
          </span>
        </button>
      </div>
      ${caption}
    `;
  }

  if (exercise.poster) {
    return `
      <div class="video-box">
        <img src="${escapeHtml(exercise.poster)}" alt="Démonstration : ${escapeHtml(nom)}" loading="lazy" />
      </div>
      ${caption}
    `;
  }

  return '';
}

export function mountYouTubeEmbed(buttonEl) {
  const container = buttonEl?.closest('[data-yt-container]');
  const ytId = buttonEl?.dataset?.loadYoutube;
  const title = buttonEl?.dataset?.ytTitle || 'Démonstration';
  if (!container || !ytId) return;

  container.innerHTML = `
    <iframe
      src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?rel=0&modestbranding=1&autoplay=1"
      title="Vidéo de démonstration : ${escapeHtml(title)}"
      allow="autoplay; encrypted-media; picture-in-picture"
      allowfullscreen
      loading="eager"
    ></iframe>
  `;
}
