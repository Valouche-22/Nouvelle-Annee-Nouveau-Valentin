import { getSwapAlternatives, resolveExercise } from './data.js';
import { formatCountdown, formatDayTitle, formatDurationSummary, formatTimeDisplay } from './date.js';
import { mountYouTubeEmbed, renderExerciseMedia } from './media.js';
import {
  clearPausedWorkout,
  getPausedWorkout,
  isSoundEnabled,
  savePausedWorkout,
  saveWorkoutSession,
  setSoundEnabled,
} from './store.js';
import { escapeHtml, ICONS } from './ui.js';

function formatExerciseRight(ex) {
  if (ex.phaseType !== 'exercice') {
    return ex.formatHabituel || formatDurationSummary(ex.duree || 60);
  }
  const target = ex.fourchette || (ex.type === 'duree' ? `${ex.duree} s` : `${ex.reps} rép.`);
  return ex.series > 1 ? `${ex.series} × ${target}` : target;
}

function renderExerciseLine(ex, seqIndex) {
  const subParts = [];
  if (ex.phaseType === 'exercice' && ex.repos > 0) subParts.push(`Repos ${ex.repos} s`);
  if (ex.charge) subParts.push(ex.charge);
  else if (ex.materiel && ex.materiel !== 'Aucun') subParts.push(ex.materiel);

  return `
    <button
      type="button"
      class="ex-line"
      data-preview-day-exercise="${seqIndex}"
      aria-label="Voir la vidéo et la consigne de ${escapeHtml(ex.nom)}"
    >
      <span>
        <span class="ex-line-name">${escapeHtml(ex.nom)}</span>
        ${subParts.length ? `<span class="ex-line-sub">${escapeHtml(subParts.join(' · '))}</span>` : ''}
      </span>
      <span class="ex-line-right tabular">
        <span>${escapeHtml(formatExerciseRight(ex))}</span>
        <span class="arrow-cue" aria-hidden="true">→</span>
      </span>
    </button>
  `;
}

export function renderSportCard(
  day,
  sport,
  { isDone = false, paused = null, showDatePrefix = false, detailed = true } = {}
) {
  if (!sport || !Array.isArray(sport.sequence) || sport.sequence.length === 0) {
    return '';
  }

  const slot = sport.debut ? `${formatTimeDisplay(sport.debut)} · ${sport.dureeEstimee} min` : `${sport.dureeEstimee} min`;
  const metaText = showDatePrefix ? `${formatDayTitle(day.date)} · ${slot}` : slot;

  let seqCursor = 0;
  const rowsHtml = detailed
    ? `
      <div class="row-list">
        ${
          sport.echauffement?.length
            ? `<div class="row-group-label">Échauffement</div>${sport.echauffement
                .map((ex) => renderExerciseLine(ex, seqCursor++))
                .join('')}`
            : ''
        }
        <div class="row-group-label">Séance (${sport.exercices.length} exercices)</div>
        ${sport.exercices.map((ex) => renderExerciseLine(ex, seqCursor++)).join('')}
        ${
          sport.retourAuCalme?.length
            ? `<div class="row-group-label">Retour au calme</div>${sport.retourAuCalme
                .map((ex) => renderExerciseLine(ex, seqCursor++))
                .join('')}`
            : ''
        }
      </div>
    `
    : '';

  let actionButtons = '';
  if (paused && paused.date === day.date && paused.titre === sport.titre) {
    const stepNum = Math.min(sport.sequence.length, (paused.exIndex || 0) + 1);
    actionButtons = `
      <button type="button" class="btn btn--primary btn--full" data-resume-workout="${escapeHtml(day.date)}">
        Reprendre la séance (étape ${stepNum} / ${sport.sequence.length}) →
      </button>
      <button type="button" class="btn btn--secondary btn--full" data-discard-paused="${escapeHtml(day.date)}">
        Abandonner la séance en cours
      </button>
    `;
  } else {
    actionButtons = `
      <button type="button" class="btn btn--primary btn--full" data-launch-workout="${escapeHtml(day.date)}">
        ${isDone ? 'Refaire la séance →' : 'Commencer la séance →'}
      </button>
    `;
  }

  return `
    <section id="section-sport" class="section-block" aria-labelledby="heading-sport">
      <h2 id="heading-sport" class="section-label">${showDatePrefix ? 'Prochaine séance' : 'Ta séance'}</h2>
      <div class="card">
        <div class="card-head">
          <h3 class="card-title">${escapeHtml(sport.titre)}</h3>
          <span class="card-meta tabular">${escapeHtml(metaText)}</span>
        </div>
        <p class="card-desc tabular">
          ${escapeHtml(sport.groupes.join(' · '))} · ${sport.exercices.length} exercices · ~${sport.caloriesEstimees} kcal dépensées (estimation)
        </p>
        ${isDone ? '<div style="margin-top:10px"><span class="callout-done">Séance effectuée</span></div>' : ''}
        ${sport.effort ? `<div class="callout-tip">${escapeHtml(sport.effort)}</div>` : ''}
        ${rowsHtml}
        <div class="card-actions">
          ${actionButtons}
          ${
            !detailed
              ? `<button type="button" class="btn btn--secondary btn--full" data-nav="training">Voir les vidéos et le détail →</button>`
              : ''
          }
        </div>
      </div>
    </section>
  `;
}

/* Pure workout progression state machine */
export function buildWorkoutPlan(sport) {
  const sequence = Array.isArray(sport?.sequence)
    ? sport.sequence.map((ex) => ({ ...ex }))
    : Array.isArray(sport?.exercices)
      ? sport.exercices.map((ex) => ({ ...ex }))
      : [];
  const totalSets = sequence.reduce((sum, ex) => sum + Math.max(1, ex.series || 1), 0);
  return { sequence, totalSets };
}

export function createWorkoutState(sport, { date = '', resumeSnapshot = null } = {}) {
  const { sequence, totalSets } = buildWorkoutPlan(sport);
  const baseIdx =
    resumeSnapshot &&
    Number.isInteger(resumeSnapshot.exIndex) &&
    resumeSnapshot.exIndex >= 0 &&
    resumeSnapshot.exIndex < sequence.length
      ? resumeSnapshot.exIndex
      : 0;

  const targetEx = sequence[baseIdx] || null;
  const baseSet =
    resumeSnapshot &&
    targetEx &&
    Number.isInteger(resumeSnapshot.setIndex) &&
    resumeSnapshot.setIndex >= 0 &&
    resumeSnapshot.setIndex < targetEx.series
      ? resumeSnapshot.setIndex
      : 0;

  const completedSetsByEx =
    Array.isArray(resumeSnapshot?.completedSetsByEx) &&
    resumeSnapshot.completedSetsByEx.length === sequence.length
      ? [...resumeSnapshot.completedSetsByEx]
      : sequence.map(() => 0);

  return {
    date,
    titre: sport?.titre || 'Séance de sport',
    groupes: sport?.groupes || [],
    caloriesEstimees: Number(sport?.caloriesEstimees) || 150,
    sequence,
    totalSets,
    exIndex: baseIdx,
    setIndex: baseSet,
    phase: targetEx ? 'active' : 'done',
    remainingSeconds:
      targetEx?.type === 'duree'
        ? resumeSnapshot?.remainingSeconds > 0
          ? resumeSnapshot.remainingSeconds
          : targetEx.duree
        : 0,
    timerRunning: false,
    timerFinished: false,
    restSeconds: 0,
    restRunning: false,
    completedSetsByEx,
    elapsedBeforePauseSeconds: Number(resumeSnapshot?.elapsedBeforePauseSeconds) || 0,
    startedAtMs: Date.now(),
    finishedAtMs: null,
    confirmExit: false,
    swapOpen: false,
  };
}

export function computeCompletedSetIndex(state) {
  let completedBefore = 0;
  for (let i = 0; i < state.exIndex; i++) {
    completedBefore += state.sequence[i]?.series || 1;
  }
  return completedBefore + state.setIndex;
}

export function getNextPosition(state) {
  const curEx = state.sequence[state.exIndex];
  if (!curEx) return null;
  if (state.setIndex + 1 < curEx.series) {
    return { exIndex: state.exIndex, setIndex: state.setIndex + 1 };
  }
  if (state.exIndex + 1 < state.sequence.length) {
    return { exIndex: state.exIndex + 1, setIndex: 0 };
  }
  return null;
}

export function getPrevPosition(state) {
  if (state.phase === 'rest') {
    return { exIndex: state.exIndex, setIndex: state.setIndex };
  }
  if (state.setIndex > 0) {
    return { exIndex: state.exIndex, setIndex: state.setIndex - 1 };
  }
  if (state.exIndex > 0) {
    const prevEx = state.sequence[state.exIndex - 1];
    return {
      exIndex: state.exIndex - 1,
      setIndex: Math.max(0, (prevEx?.series || 1) - 1),
    };
  }
  return null;
}

export function completeCurrentSet(state) {
  const curEx = state.sequence[state.exIndex];
  if (!curEx) return { ...state, phase: 'done', finishedAtMs: Date.now() };

  const completedSetsByEx = [...state.completedSetsByEx];
  completedSetsByEx[state.exIndex] = Math.min(
    curEx.series,
    Math.max(completedSetsByEx[state.exIndex] + 1, state.setIndex + 1)
  );

  const nextPos = getNextPosition(state);
  if (!nextPos) {
    return {
      ...state,
      completedSetsByEx,
      phase: 'done',
      timerRunning: false,
      restRunning: false,
      swapOpen: false,
      finishedAtMs: Date.now(),
    };
  }

  if (curEx.repos > 0) {
    return {
      ...state,
      completedSetsByEx,
      phase: 'rest',
      timerRunning: false,
      timerFinished: false,
      restSeconds: curEx.repos,
      restRunning: true,
      swapOpen: false,
    };
  }

  const nextEx = state.sequence[nextPos.exIndex];
  return {
    ...state,
    completedSetsByEx,
    exIndex: nextPos.exIndex,
    setIndex: nextPos.setIndex,
    phase: 'active',
    remainingSeconds: nextEx.type === 'duree' ? nextEx.duree : 0,
    timerRunning: false,
    timerFinished: false,
    restSeconds: 0,
    restRunning: false,
    swapOpen: false,
  };
}

export function advanceAfterRest(state) {
  const nextPos = getNextPosition(state);
  if (!nextPos) {
    return { ...state, phase: 'done', restRunning: false, finishedAtMs: Date.now() };
  }
  const nextEx = state.sequence[nextPos.exIndex];
  return {
    ...state,
    exIndex: nextPos.exIndex,
    setIndex: nextPos.setIndex,
    phase: 'active',
    remainingSeconds: nextEx.type === 'duree' ? nextEx.duree : 0,
    timerRunning: false,
    timerFinished: false,
    restSeconds: 0,
    restRunning: false,
  };
}

export function skipToNextExercise(state) {
  if (state.exIndex + 1 >= state.sequence.length) {
    return {
      ...state,
      phase: 'done',
      timerRunning: false,
      restRunning: false,
      swapOpen: false,
      finishedAtMs: Date.now(),
    };
  }
  const nextIdx = state.exIndex + 1;
  const nextEx = state.sequence[nextIdx];
  return {
    ...state,
    exIndex: nextIdx,
    setIndex: 0,
    phase: 'active',
    remainingSeconds: nextEx.type === 'duree' ? nextEx.duree : 0,
    timerRunning: false,
    timerFinished: false,
    restSeconds: 0,
    restRunning: false,
    swapOpen: false,
  };
}

export function goToPreviousStep(state) {
  const prev = getPrevPosition(state);
  if (!prev) return state;
  const prevEx = state.sequence[prev.exIndex];
  return {
    ...state,
    exIndex: prev.exIndex,
    setIndex: prev.setIndex,
    phase: 'active',
    remainingSeconds: prevEx.type === 'duree' ? prevEx.duree : 0,
    timerRunning: false,
    timerFinished: false,
    restSeconds: 0,
    restRunning: false,
    swapOpen: false,
  };
}

export function swapCurrentExercise(state, replacementRaw, libraryMap) {
  const curEx = state.sequence[state.exIndex];
  if (!curEx || !replacementRaw) return state;
  const resolved = resolveExercise(
    {
      id: replacementRaw.id,
      series: curEx.series,
      repos: curEx.repos,
    },
    libraryMap,
    curEx.phaseType
  );
  if (!resolved) return state;
  const nextSeq = [...state.sequence];
  nextSeq[state.exIndex] = resolved;
  const totalSets = nextSeq.reduce((sum, ex) => sum + Math.max(1, ex.series || 1), 0);
  return {
    ...state,
    sequence: nextSeq,
    totalSets,
    setIndex: 0,
    remainingSeconds: resolved.type === 'duree' ? resolved.duree : 0,
    timerRunning: false,
    timerFinished: false,
    swapOpen: false,
  };
}

export function computeSessionOutcome(state) {
  const elapsedSeconds = Math.max(
    1,
    Math.round(
      state.elapsedBeforePauseSeconds +
        ((state.finishedAtMs || Date.now()) - state.startedAtMs) / 1000
    )
  );
  const mainExercises = state.sequence
    .map((ex, idx) => ({ ex, idx }))
    .filter(({ ex }) => ex.phaseType !== 'echauffement' && ex.phaseType !== 'retour');

  const mainDoneCount = mainExercises.filter(
    ({ idx }) => (state.completedSetsByEx[idx] || 0) > 0
  ).length;

  const totalSetsDone = state.completedSetsByEx.reduce((a, b) => a + b, 0);
  const ratio = state.totalSets > 0 ? Math.min(1, totalSetsDone / state.totalSets) : 1;
  const caloriesEstimees =
    Math.round((state.caloriesEstimees * Math.max(0.15, ratio)) / 10) * 10;

  return {
    elapsedSeconds,
    mainDoneCount,
    mainTotal: mainExercises.length || state.sequence.length,
    caloriesEstimees,
  };
}

/**
 * Discreet sound + vibration cue when a timed exercise or rest finishes
 * so Valentin can keep the phone on the floor.
 */
function notifyTimerEnd() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 80, 120]);
    }
  } catch {}

  if (!isSoundEnabled()) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.22);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 650);
  } catch {}
}

export function createWorkoutPlayer(
  overlayEl,
  { getCatalog, onClose, onSaved, onPaused } = {}
) {
  let state = null;
  let intervalId = null;
  let targetEndMs = null;
  let wakeLock = null;

  function clearTick() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    targetEndMs = null;
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch {}
  }

  function releaseWakeLock() {
    if (wakeLock) {
      wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  }

  function startCountdown(seconds, onTick, onFinish) {
    clearTick();
    targetEndMs = Date.now() + seconds * 1000;
    intervalId = setInterval(() => {
      const left = Math.max(0, Math.ceil((targetEndMs - Date.now()) / 1000));
      onTick(left);
      if (left <= 0) {
        clearTick();
        onFinish();
      }
    }, 200);
  }

  function syncTimersAfterTransition() {
    clearTick();
    if (!state) return;

    if (state.phase === 'rest' && state.restRunning && state.restSeconds > 0) {
      startCountdown(
        state.restSeconds,
        (left) => {
          if (!state || state.phase !== 'rest') return;
          if (left !== state.restSeconds) {
            state.restSeconds = left;
            updateTimerDisplay();
          }
        },
        () => {
          if (!state || state.phase !== 'rest') return;
          notifyTimerEnd();
          state = advanceAfterRest(state);
          render();
        }
      );
    }
  }

  function updateTimerDisplay() {
    const el = overlayEl.querySelector('[data-live-timer]');
    if (!el || !state) return;
    if (state.phase === 'rest') {
      el.textContent = formatCountdown(state.restSeconds);
    } else if (state.phase === 'active') {
      el.textContent = formatCountdown(state.remainingSeconds);
    }
  }

  function getStepHeaderLabel(curEx) {
    if (!curEx) return 'Séance terminée';
    if (curEx.phaseType === 'echauffement') return 'Échauffement';
    if (curEx.phaseType === 'retour') return 'Retour au calme';
    const mainSteps = state.sequence.filter((s) => s.phaseType === 'exercice');
    const mainPos = mainSteps.indexOf(curEx) + 1;
    return `Exercice ${mainPos} / ${mainSteps.length} · Série ${state.setIndex + 1} / ${curEx.series}`;
  }

  function render() {
    if (!state) return;

    const soundOn = isSoundEnabled();
    const curEx = state.sequence[state.exIndex];
    const progressPct =
      state.phase === 'done'
        ? 100
        : Math.round((computeCompletedSetIndex(state) / Math.max(1, state.totalSets)) * 100);
    const stepLabel = state.phase === 'done' ? 'Séance terminée' : getStepHeaderLabel(curEx);

    const confirmBar = state.confirmExit
      ? `
        <div class="workout-confirm">
          <span>Quitter la séance ?</span>
          <div class="workout-confirm-actions">
            <button type="button" class="btn--ghost" data-w-action="cancel-exit">Continuer</button>
            <button type="button" class="btn--ghost" data-w-action="pause-exit">Mettre en pause</button>
            <button type="button" class="btn--danger-text" data-w-action="abandon-exit">Abandonner</button>
          </div>
        </div>
      `
      : '';

    const catalog = getCatalog?.() || { list: [], map: new Map() };
    const swapAlternatives =
      state.phase === 'active' && curEx?.phaseType === 'exercice'
        ? getSwapAlternatives(
            curEx,
            catalog.list,
            state.sequence.map((s) => s.id)
          )
        : [];

    const swapPanel =
      state.swapOpen && swapAlternatives.length > 0
        ? `
          <div class="swap-panel">
            <div class="swap-panel-inner">
              <div class="swap-head">
                <span>Remplacer par un autre exercice (${escapeHtml(curEx.groupe)})</span>
                <button type="button" class="btn--ghost" data-w-action="toggle-swap">Annuler</button>
              </div>
              <div class="swap-options">
                ${swapAlternatives
                  .map(
                    (alt) => `
                      <button type="button" class="btn btn--secondary btn--pill" data-swap-to="${escapeHtml(alt.id)}">
                        ${escapeHtml(alt.nom)}
                      </button>
                    `
                  )
                  .join('')}
              </div>
            </div>
          </div>
        `
        : '';

    let bodyHtml = '';
    let footerHtml = '';

    if (state.phase === 'active' && curEx) {
      const hasPrev = getPrevPosition(state) !== null;
      const isLastSetOverall = getNextPosition(state) === null;
      const isLastStep = state.exIndex + 1 >= state.sequence.length;
      const phaseLabel =
        curEx.phaseType === 'echauffement'
          ? 'Échauffement'
          : curEx.phaseType === 'retour'
            ? 'Retour au calme'
            : curEx.sousGroupe || curEx.groupe;

      let targetHtml = '';
      if (curEx.type === 'reps') {
        targetHtml = `
          <div class="workout-target-strip">
            <div>
              <div class="workout-target-main tabular">${escapeHtml(curEx.fourchette || `${curEx.reps} répétitions`)}</div>
              <div class="workout-target-sub">
                Série ${state.setIndex + 1} sur ${curEx.series}${curEx.charge ? ` · ${escapeHtml(curEx.charge)}` : ''}
              </div>
            </div>
          </div>
        `;
      } else {
        targetHtml = `
          <div class="workout-target-strip">
            <div>
              <div class="workout-target-main tabular ${state.timerFinished ? 'is-finished' : ''}" data-live-timer>
                ${formatCountdown(state.remainingSeconds)}
              </div>
              <div class="workout-target-sub">
                ${
                  state.timerFinished
                    ? 'Temps écoulé'
                    : state.timerRunning
                      ? 'Minuteur en cours'
                      : curEx.fourchette || `${formatDurationSummary(curEx.duree)}`
                }
              </div>
            </div>
            <div class="workout-timer-actions">
              <button type="button" class="btn btn--secondary btn--pill" data-w-action="toggle-ex-timer">
                ${state.timerRunning ? `${ICONS.pause} Pause` : `${ICONS.play} ${state.remainingSeconds < curEx.duree && state.remainingSeconds > 0 ? 'Reprendre' : 'Démarrer'}`}
              </button>
              <button type="button" class="icon-btn" data-w-action="reset-ex-timer" aria-label="Réinitialiser le minuteur">
                ${ICONS.reset}
              </button>
            </div>
          </div>
        `;
      }

      const cuesHtml =
        curEx.points?.length > 0
          ? `<div class="workout-cues-card"><ul class="cue-list">${curEx.points
              .map((p) => `<li class="cue-item">${escapeHtml(p)}</li>`)
              .join('')}</ul></div>`
          : `<div class="workout-cues-card"><p class="card-desc">${escapeHtml(curEx.consigne)}</p></div>`;

      bodyHtml = `
        <div class="workout-head-row">
          <div>
            <div class="workout-phase">${escapeHtml(phaseLabel)}</div>
            <h2 class="workout-ex-name">${escapeHtml(curEx.nom)}</h2>
          </div>
          ${
            swapAlternatives.length > 0
              ? `<button type="button" class="btn btn--secondary btn--pill" data-w-action="toggle-swap">Remplacer</button>`
              : ''
          }
        </div>

        ${renderExerciseMedia(curEx, { loop: true })}
        ${targetHtml}
        ${cuesHtml}
      `;

      const primaryLabel = isLastSetOverall
        ? 'Terminer la séance'
        : curEx.phaseType === 'echauffement'
          ? 'Échauffement fait · Continuer'
          : curEx.phaseType === 'retour'
            ? 'Terminer la séance'
            : 'Série validée';

      footerHtml = `
        <div class="workout-footer-inner">
          <button type="button" class="btn btn--primary btn--full" data-w-action="complete-set">
            ${primaryLabel}
          </button>
          <div class="workout-nav-row">
            <button type="button" class="btn btn--secondary" data-w-action="prev" ${hasPrev ? '' : 'disabled'}>
              ${ICONS.prev} Précédent
            </button>
            <button type="button" class="btn btn--secondary" data-w-action="next-ex">
              ${isLastStep ? 'Terminer' : 'Passer'} ${ICONS.next}
            </button>
          </div>
        </div>
      `;
    } else if (state.phase === 'rest') {
      const nextPos = getNextPosition(state);
      const nextEx = nextPos ? state.sequence[nextPos.exIndex] : null;
      const nextSpec = nextEx
        ? `${nextEx.series > 1 ? `Série ${nextPos.setIndex + 1}/${nextEx.series} · ` : ''}${
            nextEx.fourchette || (nextEx.type === 'duree' ? `${nextEx.duree} s` : `${nextEx.reps} répétitions`)
          }`
        : '';

      bodyHtml = `
        <div class="rest-screen">
          <div class="rest-label">Repos</div>
          <div class="rest-timer tabular" data-live-timer>${formatCountdown(state.restSeconds)}</div>

          <div class="rest-controls">
            <button type="button" class="btn btn--secondary btn--pill" data-w-action="toggle-rest-timer">
              ${state.restRunning ? `${ICONS.pause} Pause` : `${ICONS.play} Reprendre`}
            </button>
            <button type="button" class="btn btn--secondary btn--pill" data-w-action="add-rest">+15 s</button>
          </div>

          ${
            nextEx
              ? `
                <div class="rest-next-card">
                  <div class="rest-next-kicker">À suivre</div>
                  <div class="rest-next-title">${escapeHtml(nextEx.nom)}</div>
                  <div class="rest-next-spec tabular">${escapeHtml(nextSpec)}</div>
                </div>
              `
              : ''
          }
        </div>
      `;

      footerHtml = `
        <div class="workout-footer-inner">
          <button type="button" class="btn btn--primary btn--full" data-w-action="skip-rest">
            Passer le repos
          </button>
          <div class="workout-nav-row">
            <button type="button" class="btn btn--secondary" data-w-action="prev">
              ${ICONS.prev} Précédent
            </button>
            <button type="button" class="btn btn--secondary" data-w-action="next-ex">
              Passer ${ICONS.next}
            </button>
          </div>
        </div>
      `;
    } else {
      const outcome = computeSessionOutcome(state);

      bodyHtml = `
        <div class="done-screen">
          <div>
            <span class="callout-done">Terminée</span>
            <h2 class="done-title" style="margin-top:10px">Séance terminée</h2>
            <p class="card-desc">${escapeHtml(state.titre)}</p>
          </div>

          <div class="done-metrics">
            <div class="done-metric">
              <div class="done-metric-val tabular">${escapeHtml(formatDurationSummary(outcome.elapsedSeconds))}</div>
              <div class="done-metric-lbl">Durée réelle</div>
            </div>
            <div class="done-metric">
              <div class="done-metric-val tabular">${outcome.mainDoneCount} / ${outcome.mainTotal}</div>
              <div class="done-metric-lbl">Exercices faits</div>
            </div>
            <div class="done-metric">
              <div class="done-metric-val tabular">~${outcome.caloriesEstimees}</div>
              <div class="done-metric-lbl">kcal (estimation)</div>
            </div>
          </div>

          <div class="card">
            <div class="row-list row-list--flush">
              ${state.sequence
                .map((ex, i) => {
                  const doneSets = state.completedSetsByEx[i] || 0;
                  const status =
                    ex.series === 1
                      ? doneSets > 0
                        ? 'Fait'
                        : 'Passé'
                      : `${doneSets} / ${ex.series} séries`;
                  return `
                    <div class="history-row">
                      <span>${escapeHtml(ex.nom)}</span>
                      <span class="history-meta tabular">${escapeHtml(status)}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;

      footerHtml = `
        <div class="workout-footer-inner">
          <button type="button" class="btn btn--primary btn--full" data-w-action="finish-save">
            Séance terminée
          </button>
        </div>
      `;
    }

    overlayEl.innerHTML = `
      <div class="workout-progress-bar" aria-hidden="true">
        <div class="workout-progress-fill" style="width: ${progressPct}%"></div>
      </div>

      <div class="workout-topbar">
        <button type="button" class="icon-btn" data-w-action="request-close" aria-label="Quitter ou mettre en pause">
          ${ICONS.close}
        </button>
        <div class="workout-step-meta tabular">${escapeHtml(stepLabel)}</div>
        <div class="workout-topbar-right">
          <button
            type="button"
            class="icon-btn"
            data-w-action="toggle-sound"
            aria-label="${soundOn ? 'Couper le signal sonore' : 'Activer le signal sonore'}"
          >
            ${soundOn ? ICONS.soundOn : ICONS.soundOff}
          </button>
        </div>
      </div>

      ${confirmBar}
      ${swapPanel}

      <div class="workout-body">
        ${bodyHtml}
      </div>

      <div class="workout-footer">
        ${footerHtml}
      </div>
    `;
  }

  function handleAction(action) {
    if (!state) return;

    switch (action) {
      case 'request-close': {
        if (state.phase === 'done') {
          clearPausedWorkout();
          close();
        } else {
          state.confirmExit = !state.confirmExit;
          state.swapOpen = false;
          render();
        }
        break;
      }
      case 'cancel-exit': {
        state.confirmExit = false;
        render();
        break;
      }
      case 'pause-exit': {
        const elapsed =
          state.elapsedBeforePauseSeconds + Math.round((Date.now() - state.startedAtMs) / 1000);
        savePausedWorkout({
          date: state.date,
          titre: state.titre,
          exIndex: state.exIndex,
          setIndex: state.setIndex,
          remainingSeconds: state.remainingSeconds,
          completedSetsByEx: state.completedSetsByEx,
          elapsedBeforePauseSeconds: elapsed,
          savedAt: new Date().toISOString(),
        });
        close();
        onPaused?.();
        break;
      }
      case 'abandon-exit': {
        clearPausedWorkout();
        close();
        onPaused?.();
        break;
      }
      case 'toggle-swap': {
        state.swapOpen = !state.swapOpen;
        state.confirmExit = false;
        render();
        break;
      }
      case 'toggle-sound': {
        setSoundEnabled(!isSoundEnabled());
        render();
        break;
      }
      case 'toggle-ex-timer': {
        const curEx = state.sequence[state.exIndex];
        if (!curEx || curEx.type !== 'duree') return;
        if (state.timerRunning) {
          clearTick();
          state.timerRunning = false;
          render();
        } else {
          const secs = state.remainingSeconds > 0 ? state.remainingSeconds : curEx.duree;
          state.remainingSeconds = secs;
          state.timerRunning = true;
          state.timerFinished = false;
          render();
          startCountdown(
            secs,
            (left) => {
              if (!state || state.phase !== 'active') return;
              if (left !== state.remainingSeconds) {
                state.remainingSeconds = left;
                updateTimerDisplay();
              }
            },
            () => {
              if (!state || state.phase !== 'active') return;
              state.remainingSeconds = 0;
              state.timerRunning = false;
              state.timerFinished = true;
              notifyTimerEnd();
              render();
            }
          );
        }
        break;
      }
      case 'reset-ex-timer': {
        const curEx = state.sequence[state.exIndex];
        if (!curEx || curEx.type !== 'duree') return;
        clearTick();
        state.remainingSeconds = curEx.duree;
        state.timerRunning = false;
        state.timerFinished = false;
        render();
        break;
      }
      case 'complete-set': {
        clearTick();
        state = completeCurrentSet(state);
        render();
        syncTimersAfterTransition();
        break;
      }
      case 'toggle-rest-timer': {
        if (state.phase !== 'rest') return;
        if (state.restRunning) {
          clearTick();
          state.restRunning = false;
          render();
        } else {
          state.restRunning = true;
          render();
          syncTimersAfterTransition();
        }
        break;
      }
      case 'add-rest': {
        if (state.phase !== 'rest') return;
        state.restSeconds += 15;
        render();
        if (state.restRunning) syncTimersAfterTransition();
        break;
      }
      case 'skip-rest': {
        clearTick();
        state = advanceAfterRest(state);
        render();
        break;
      }
      case 'prev': {
        clearTick();
        state = goToPreviousStep(state);
        render();
        break;
      }
      case 'next-ex': {
        clearTick();
        state = skipToNextExercise(state);
        render();
        break;
      }
      case 'finish-save': {
        const outcome = computeSessionOutcome(state);
        clearPausedWorkout();
        saveWorkoutSession({
          date: state.date,
          titre: state.titre,
          groupes: state.groupes,
          dureeSecondes: outcome.elapsedSeconds,
          exercicesFaits: outcome.mainDoneCount,
          exercicesTotal: outcome.mainTotal,
          caloriesEstimees: outcome.caloriesEstimees,
        });
        close();
        onSaved?.(outcome);
        break;
      }
    }
  }

  function onOverlayClick(event) {
    const ytBtn = event.target.closest('[data-load-youtube]');
    if (ytBtn) {
      mountYouTubeEmbed(ytBtn);
      return;
    }

    const swapBtn = event.target.closest('[data-swap-to]');
    if (swapBtn && state) {
      const catalog = getCatalog?.() || { map: new Map() };
      const alt = catalog.map.get(swapBtn.dataset.swapTo);
      if (alt) {
        clearTick();
        state = swapCurrentExercise(state, alt, catalog.map);
        render();
      }
      return;
    }

    const btn = event.target.closest('[data-w-action]');
    if (btn) handleAction(btn.dataset.wAction);
  }

  function onKeyDown(event) {
    if (!state) return;
    if (event.key === 'Escape') handleAction('request-close');
  }

  function open(sport, { date = '', resume = false } = {}) {
    clearTick();
    const resumeSnapshot = resume ? getPausedWorkout(date) : null;
    state = createWorkoutState(sport, { date, resumeSnapshot });
    overlayEl.hidden = false;
    document.body.classList.add('no-scroll');
    overlayEl.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onKeyDown);
    requestWakeLock();
    render();
  }

  function close() {
    clearTick();
    releaseWakeLock();
    state = null;
    overlayEl.hidden = true;
    overlayEl.innerHTML = '';
    document.body.classList.remove('no-scroll');
    overlayEl.removeEventListener('click', onOverlayClick);
    document.removeEventListener('keydown', onKeyDown);
    onClose?.();
  }

  return { open, close };
}
