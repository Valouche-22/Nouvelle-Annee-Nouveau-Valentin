import { escapeHtml, ICONS } from './ui.js';

let activeObserver = null;

/**
 * Renders a tight portrait (3:4) autoplaying, muted, looping MP4 demonstration.
 * Zero heavy player controls, zero credits in UI, crisp instant t=0 poster.
 */
export function renderPortraitVideo(
  exercise,
  { badge = '', badgeVariant = '', interactive = true, eager = false } = {}
) {
  if (!exercise || !exercise.video) return '';
  const nom = exercise.nom || 'Exercice';
  const posterAttr = exercise.poster ? ` poster="${escapeHtml(exercise.poster)}"` : '';
  const objPos = exercise.objectPosition
    ? ` style="object-position:${escapeHtml(exercise.objectPosition)}"`
    : '';
  const badgeHtml = badge
    ? `<span class="video-phase-badge ${badgeVariant === 'yellow' ? 'video-phase-badge--yellow' : ''}">${escapeHtml(badge)}</span>`
    : '';
  const interactAttrs = interactive
    ? ` data-toggle-video role="button" tabindex="0" aria-label="Mettre en pause ou lire : ${escapeHtml(nom)}"`
    : '';

  return `
    <div class="portrait-video-wrap"${interactAttrs}>
      ${badgeHtml}
      <video
        src="${escapeHtml(exercise.video)}"${posterAttr}${objPos}
        autoplay
        muted
        loop
        playsinline
        preload="${eager ? 'auto' : 'metadata'}"
        data-managed-video
        aria-label="Démonstration : ${escapeHtml(nom)}"
      ></video>
      ${
        interactive
          ? `<span class="video-pause-indicator" aria-hidden="true">${ICONS.play}</span>`
          : ''
      }
    </div>
  `;
}

export function playVideoSafely(videoEl) {
  if (!videoEl) return;
  videoEl.muted = true;
  videoEl.defaultMuted = true;
  videoEl.playsInline = true;
  const wrap = videoEl.closest('.portrait-video-wrap');
  const p = videoEl.play();
  if (p && typeof p.then === 'function') {
    p.then(() => {
      if (wrap) wrap.classList.remove('is-paused');
    }).catch(() => {
      if (wrap) wrap.classList.add('is-paused');
    });
  } else if (wrap) {
    wrap.classList.remove('is-paused');
  }
}

export function pauseVideoSafely(videoEl) {
  if (!videoEl) return;
  try {
    videoEl.pause();
  } catch {}
  const wrap = videoEl.closest('.portrait-video-wrap');
  if (wrap) wrap.classList.add('is-paused');
}

export function toggleManagedVideo(wrapEl) {
  const video = wrapEl?.querySelector('video');
  if (!video) return;
  if (video.paused) {
    video.dataset.userPaused = '';
    playVideoSafely(video);
  } else {
    video.dataset.userPaused = '1';
    pauseVideoSafely(video);
  }
}

export function pauseAllVideos(container = document) {
  const videos = container.querySelectorAll('video[data-managed-video]');
  videos.forEach((v) => {
    try {
      v.pause();
    } catch {}
  });
}

/**
 * Starts every visible portrait video automatically in muted loop and pauses
 * offscreen videos to preserve battery and decoding smoothness on mobile.
 */
export function observeAutoplayVideos(rootEl = document) {
  if (activeObserver) {
    activeObserver.disconnect();
    activeObserver = null;
  }

  const videos = [...rootEl.querySelectorAll('video[data-managed-video]')];
  if (videos.length === 0) return;

  if (typeof IntersectionObserver !== 'function') {
    videos.forEach((v) => playVideoSafely(v));
    return;
  }

  activeObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (video.dataset.userPaused !== '1') {
            playVideoSafely(video);
          }
        } else {
          try {
            video.pause();
          } catch {}
        }
      }
    },
    { threshold: 0.2 }
  );

  for (const v of videos) {
    activeObserver.observe(v);
  }
}
