import { escapeHtml, ICONS } from './ui.js';

/**
 * Renders a portrait autoplay video ONLY inside the active guided workout player
 * or an opened exercise detail sheet — NEVER autoplayed across the 120-item library.
 * Includes pause/play, speed toggle (0.75x / 1x), fullscreen, and fallback play overlay.
 */
export function renderActivePortraitVideo(exercise) {
  if (!exercise || !exercise.video) return '';
  const nom = exercise.nom || 'Exercice';
  const posterAttr = exercise.poster ? ` poster="${escapeHtml(exercise.poster)}"` : '';

  return `
    <div class="portrait-video-wrap" data-active-video-wrap>
      <video
        src="${escapeHtml(exercise.video)}"${posterAttr}
        autoplay
        muted
        loop
        playsinline
        preload="auto"
        data-active-video
        aria-label="Vidéo de démonstration : ${escapeHtml(nom)}"
      ></video>
      <button
        type="button"
        class="video-fallback-play"
        data-video-action="toggle-play"
        aria-label="Lire la vidéo de démonstration : ${escapeHtml(nom)}"
      >
        <span class="video-fallback-circle" aria-hidden="true">${ICONS.play}</span>
      </button>
      <div class="video-controls-bar">
        <button
          type="button"
          class="video-ctrl-btn"
          data-video-action="toggle-play"
          aria-label="Mettre en pause ou lire la vidéo"
        >
          ${ICONS.pause}
        </button>
        <div style="display:flex;gap:6px">
          <button
            type="button"
            class="video-ctrl-btn tabular"
            data-video-action="toggle-speed"
            aria-label="Changer la vitesse de lecture"
          >
            1×
          </button>
          <button
            type="button"
            class="video-ctrl-btn"
            data-video-action="fullscreen"
            aria-label="Afficher la vidéo en plein écran"
          >
            ${ICONS.fullscreen}
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders click-to-load official privacy-enhanced YouTube embed (never downloads or re-hosts).
 */
export function renderYouTubeDemo(exercise) {
  if (!exercise || !exercise.youtubeId) return '';
  const nom = exercise.nom || 'Exercice';
  return `
    <div class="yt-embed-box" data-yt-box>
      <button
        type="button"
        class="yt-launch-btn"
        data-load-youtube="${escapeHtml(exercise.youtubeId)}"
        data-yt-title="${escapeHtml(nom)}"
        aria-label="Charger la démonstration YouTube pour ${escapeHtml(nom)}"
      >
        ${ICONS.play}
        <span>Voir la démonstration (YouTube)</span>
      </button>
    </div>
  `;
}

export function mountYouTubeEmbed(btn) {
  const box = btn?.closest('[data-yt-box]');
  const ytId = btn?.dataset?.loadYoutube;
  const title = btn?.dataset?.ytTitle || 'Démonstration';
  if (!box || !ytId) return;
  box.innerHTML = `
    <iframe
      src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?rel=0&modestbranding=1&autoplay=1"
      title="Démonstration : ${escapeHtml(title)}"
      allow="autoplay; encrypted-media; picture-in-picture"
      allowfullscreen
      loading="eager"
    ></iframe>
  `;
}

export function playVideoSafely(videoEl) {
  if (!videoEl) return;
  videoEl.muted = true;
  videoEl.defaultMuted = true;
  videoEl.playsInline = true;
  const wrap = videoEl.closest('[data-active-video-wrap]');
  const syncPauseIcon = (paused) => {
    if (!wrap) return;
    wrap.classList.toggle('is-paused', paused);
    const btn = wrap.querySelector('[data-video-action="toggle-play"]:not(.video-fallback-play)');
    if (btn) btn.innerHTML = paused ? ICONS.play : ICONS.pause;
  };
  const p = videoEl.play();
  if (p && typeof p.then === 'function') {
    p.then(() => syncPauseIcon(false)).catch(() => syncPauseIcon(true));
  } else {
    syncPauseIcon(false);
  }
}

export function pauseVideoSafely(videoEl) {
  if (!videoEl) return;
  try {
    videoEl.pause();
  } catch {}
  const wrap = videoEl.closest('[data-active-video-wrap]');
  if (wrap) {
    wrap.classList.add('is-paused');
    const btn = wrap.querySelector('[data-video-action="toggle-play"]:not(.video-fallback-play)');
    if (btn) btn.innerHTML = ICONS.play;
  }
}

export function handleVideoControlClick(btnEl) {
  const wrap = btnEl?.closest('[data-active-video-wrap]');
  const video = wrap?.querySelector('video');
  if (!video) return;
  const action = btnEl.dataset.videoAction;

  if (action === 'toggle-play') {
    if (video.paused) playVideoSafely(video);
    else pauseVideoSafely(video);
  } else if (action === 'toggle-speed') {
    const nextRate = video.playbackRate < 0.95 ? 1 : 0.75;
    video.playbackRate = nextRate;
    btnEl.textContent = nextRate === 1 ? '1×' : '0,75×';
  } else if (action === 'fullscreen') {
    if (typeof video.requestFullscreen === 'function') {
      video.requestFullscreen().catch(() => {});
    } else if (typeof video.webkitEnterFullscreen === 'function') {
      try {
        video.webkitEnterFullscreen();
      } catch {}
    }
  }
}

export function pauseAllVideos(container = document) {
  container.querySelectorAll('video').forEach((v) => {
    try {
      v.pause();
    } catch {}
  });
}
