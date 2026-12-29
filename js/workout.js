import { formatCountdown, formatDurationSummary, formatTimeDisplay } from './date.js';
import { renderExerciseVisual } from './exercises-svg.js';
import {
  clearPausedWorkout,
  getPausedWorkout,
  isSoundEnabled,
  savePausedWorkout,
  saveWorkoutSession,
  setSoundEnabled,
} from './store.js';
import { escapeHtml, ICONS } from './ui.js';

function renderExerciseRow(ex, seqIndex, labelIndex) {
  const target = ex.type === 'duree' ? `${ex.duree} s` : `${ex.reps} rép.`;
  const spec = ex.series > 1 ? `${ex.series} × ${target}` : target;
  const subParts = [];
  if (ex.repos > 0 && ex.phaseType === 'exercice') subParts.push(`Repos ${ex.repos} s`);
  if (ex.charge) subParts.push(ex.charge);
  else if (ex.materiel && ex.materiel !== 'Aucun') subParts.push(ex.materiel);

  return `
    <button
      type="button"
      class="exercise-row"
      data-preview-day-exercise="${seqIndex}"
      aria-label="Voir les détails de ${escapeHtml(ex.nom)}"
    >
      <span class="exercise-index tabular">${escapeHtml(labelIndex)}</span>
      <span>
        <span class="exercise-name">${escapeHtml(ex.nom)}</span>
        ${subParts.length ? `<span class="exercise-sub">${escapeHtml(subParts.join(' · '))}</span>` : ''}
      </span>
      <span class="exercise-right">
        <span class="exercise-spec tabular">${escapeHtml(spec)}</span>
        ${ICONS.chevronRight}
      </span>
    </button>
  `;
}

export function renderSportSection(day, sport, { isDone = false, paused = null } = {}) {
  if (!sport || !Array.isArray(sport.sequence) || sport.sequence.length === 0) {
    return '';
  }

  const slotLabel = sport.debut
    ? `${formatTimeDisplay(sport.debut)} · ${sport.dureeEstimee} min`
    : `${sport.dureeEstimee} min`;

  const pills = [
    ...(sport.groupes || []).map((g) => `<span class="tag-pill">${escapeHtml(g)}</span>`),
    `<span class="tag-pill tag-pill--accent tabular">~${sport.caloriesEstimees} kcal (est.)</span>`,
    `<span class="tag-pill tabular">${sport.exercices.length} exercices</span>`,
  ];

  let seqCursor = 0;
  const warmupHtml =
    sport.echauffement?.length > 0
      ? `
        <div class="exercise-group-sep">Échauffement</div>
        ${sport.echauffement
          .map((ex) => renderExerciseRow(ex, seqCursor++, '·'))
          .join('')}
      `
      : '';

  const mainHtml = `
    <div class="exercise-group-sep">Séance principale</div>
    ${sport.exercices
      .map((ex, idx) => renderExerciseRow(ex, seqCursor++, String(idx + 1)))
      .join('')}
  `;

  const cooldownHtml =
    sport.retourAuCalme?.length > 0
      ? `
        <div class="exercise-group-sep">Retour au calme</div>
        ${sport.retourAuCalme
          .map((ex) => renderExerciseRow(ex, seqCursor++, '·'))
          .join('')}
      `
      : '';

  let actionsHtml = '';
  if (paused && paused.date === day.date && paused.titre === sport.titre) {
    const stepNum = Math.min(sport.sequence.length, (paused.exIndex || 0) + 1);
    actionsHtml = `
      <div class="btn-stack">
        <button
          type="button"
          class="btn btn--primary btn--full"
          data-resume-workout="${escapeHtml(day.date)}"
        >
          Reprendre la séance (étape ${stepNum} / ${sport.sequence.length})
        </button>
        <button
          type="button"
          class="btn btn--secondary btn--full"
          data-discard-paused="${escapeHtml(day.date)}"
        >
          Abandonner et repartir à zéro
        </button>
      </div>
    `;
  } else {
    actionsHtml = `
      <button
        type="button"
        class="btn btn--primary btn--full"
        data-launch-workout="${escapeHtml(day.date)}"
      >
        ${isDone ? 'Séance terminée · Recommencer' : 'Commencer la séance'}
      </button>
    `;
  }

  return `
    <section id="section-sport" class="day-section" aria-labelledby="heading-sport">
      <div class="section-header">
        <h2 id="heading-sport" class="section-kicker section-kicker--sport">Séance de sport</h2>
        <span class="section-meta tabular">${escapeHtml(slotLabel)}</span>
      </div>

      <h3 class="section-title">${escapeHtml(sport.titre)}</h3>
      <div class="meta-pills">${pills.join('')}</div>
      ${sport.note ? `<p class="section-note">${escapeHtml(sport.note)}</p>` : ''}

      <div class="exercise-list">
        ${warmupHtml}
        ${mainHtml}
        ${cooldownHtml}
      </div>

      ${actionsHtml}
    </section>
  `;
}

/**
 * Pure state machine helpers for guided workout progression (unit tested).
 */
export function buildWorkoutPlan(sport) {
  const sequence = Array.isArray(sport?.sequence)
    ? sport.sequence
    : Array.isArray(sport?.exercices)
      ? sport.exercices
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
  };
}

export function advanceAfterRest(state) {
  const nextPos = getNextPosition(state);
  if (!nextPos) {
    return {
      ...state,
      phase: 'done',
      restRunning: false,
      finishedAtMs: Date.now(),
    };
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
  const caloriesEstimees = Math.round(state.caloriesEstimees * Math.max(0.15, ratio));

  return {
    elapsedSeconds,
    mainDoneCount,
    mainTotal: mainExercises.length || state.sequence.length,
    caloriesEstimees,
  };
}

function playGentleCue() {
  if (!isSoundEnabled()) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Optional audio
  }
}

export function createWorkoutPlayer(overlayEl, { onClose, onSaved, onPaused } = {}) {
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
    } catch {
      // Optional
    }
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
          playGentleCue();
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
    if (curEx.phaseType === 'echauffement') {
      return 'Échauffement';
    }
    if (curEx.phaseType === 'retour') {
      return 'Retour au calme';
    }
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

    let bodyHtml = '';
    let footerHtml = '';

    if (state.phase === 'active' && curEx) {
      const hasPrev = getPrevPosition(state) !== null;
      const isLastSetOverall = getNextPosition(state) === null;
      const isLastStep = state.exIndex + 1 >= state.sequence.length;

      const phaseBadgeClass =
        curEx.phaseType === 'echauffement'
          ? 'workout-phase-pill workout-phase-pill--warmup'
          : curEx.phaseType === 'retour'
            ? 'workout-phase-pill workout-phase-pill--cooldown'
            : 'workout-phase-pill';
      const phaseBadgeText =
        curEx.phaseType === 'echauffement'
          ? 'Échauffement'
          : curEx.phaseType === 'retour'
            ? 'Retour au calme'
            : curEx.sousGroupe || curEx.groupe;

      let counterHtml = '';
      if (curEx.type === 'reps') {
        counterHtml = `
          <div class="workout-counter-box">
            <div class="workout-target-value tabular">${curEx.reps}</div>
            <div class="workout-target-label">répétitions${curEx.charge ? ` · ${escapeHtml(curEx.charge)}` : ''}</div>
          </div>
        `;
      } else {
        counterHtml = `
          <div class="workout-counter-box">
            <div class="workout-target-value tabular ${state.timerFinished ? 'is-finished' : ''}" data-live-timer>
              ${formatCountdown(state.remainingSeconds)}
            </div>
            <div class="workout-target-label">
              ${state.timerFinished ? 'Temps écoulé' : state.timerRunning ? 'En cours' : `Minuteur · ${curEx.duree} s`}
            </div>
            <div class="workout-timer-controls">
              <button type="button" class="btn btn--secondary" data-w-action="toggle-ex-timer">
                ${state.timerRunning ? `${ICONS.pause} Pause` : `${ICONS.play} ${state.remainingSeconds < curEx.duree && state.remainingSeconds > 0 ? 'Reprendre' : 'Démarrer'}`}
              </button>
              <button type="button" class="btn btn--ghost" data-w-action="reset-ex-timer" aria-label="Réinitialiser le minuteur">
                ${ICONS.reset} Réinitialiser
              </button>
            </div>
          </div>
        `;
      }

      bodyHtml = `
        <div class="workout-heading">
          <div class="${phaseBadgeClass}">${escapeHtml(phaseBadgeText)}</div>
          <h2 class="workout-ex-name">${escapeHtml(curEx.nom)}</h2>
        </div>

        <div class="workout-stage">
          ${renderExerciseVisual(curEx)}
        </div>

        <p class="workout-consigne">${escapeHtml(curEx.consigne)}</p>

        ${counterHtml}
      `;

      const primaryLabel = isLastSetOverall
        ? 'Terminer la séance'
        : curEx.phaseType === 'echauffement'
          ? "Échauffement fait · Continuer"
          : curEx.phaseType === 'retour'
            ? 'Terminer la séance'
            : curEx.type === 'duree' && !state.timerFinished
              ? 'Valider cette série'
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
            <button type="button" class="btn btn--secondary" data-w-action="next-ex" aria-label="${isLastStep ? 'Terminer la séance' : 'Passer à la suite'}">
              ${isLastStep ? 'Terminer' : 'Passer'} ${ICONS.next}
            </button>
          </div>
        </div>
      `;
    } else if (state.phase === 'rest') {
      const nextPos = getNextPosition(state);
      const nextEx = nextPos ? state.sequence[nextPos.exIndex] : null;
      const nextTarget = nextEx
        ? nextEx.type === 'duree'
          ? `${nextEx.series > 1 ? `Série ${nextPos.setIndex + 1}/${nextEx.series} · ` : ''}${nextEx.duree} s`
          : `Série ${nextPos.setIndex + 1}/${nextEx.series} · ${nextEx.reps} répétitions`
        : '';

      bodyHtml = `
        <div class="rest-screen">
          <div class="rest-label">Repos</div>
          <div class="rest-timer tabular" data-live-timer>${formatCountdown(state.restSeconds)}</div>

          <div class="rest-actions">
            <button type="button" class="btn btn--secondary" data-w-action="toggle-rest-timer">
              ${state.restRunning ? `${ICONS.pause} Pause` : `${ICONS.play} Reprendre`}
            </button>
            <button type="button" class="btn btn--secondary" data-w-action="add-rest">+15 s</button>
          </div>

          ${
            nextEx
              ? `
                <div class="rest-next-box">
                  <div class="rest-next-label">À suivre</div>
                  <div class="rest-next-title">${escapeHtml(nextEx.nom)}</div>
                  <div class="rest-next-spec tabular">${escapeHtml(nextTarget)}</div>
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
            <button type="button" class="btn btn--secondary" data-w-action="next-ex" aria-label="Passer à l'exercice suivant">
              Passer ${ICONS.next}
            </button>
          </div>
        </div>
      `;
    } else {
      const outcome = computeSessionOutcome(state);

      bodyHtml = `
        <div class="done-screen">
          <div class="done-header">
            <div class="done-check" aria-hidden="true">${ICONS.check}</div>
            <h2 class="done-title">Séance terminée</h2>
            <p class="done-subtitle">${escapeHtml(state.titre)}</p>
          </div>

          <div class="done-metrics">
            <div>
              <div class="done-metric-val tabular">${escapeHtml(formatDurationSummary(outcome.elapsedSeconds))}</div>
              <div class="done-metric-lbl">Durée réelle</div>
            </div>
            <div>
              <div class="done-metric-val tabular">${outcome.mainDoneCount} / ${outcome.mainTotal}</div>
              <div class="done-metric-lbl">Exercices faits</div>
            </div>
            <div>
              <div class="done-metric-val tabular">~${outcome.caloriesEstimees}</div>
              <div class="done-metric-lbl">kcal (est.)</div>
            </div>
          </div>

          <div class="done-ex-list">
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
                  <div class="done-ex-row">
                    <span>${escapeHtml(ex.nom)}</span>
                    <span class="done-ex-status tabular">${escapeHtml(status)}</span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `;

      footerHtml = `
        <div class="workout-footer-inner">
          <button type="button" class="btn btn--primary btn--full" data-w-action="finish-save">
            Séance terminée · Enregistrer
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
        <button
          type="button"
          class="icon-btn"
          data-w-action="toggle-sound"
          aria-label="${soundOn ? 'Couper le signal sonore' : 'Activer le signal sonore'}"
        >
          ${soundOn ? ICONS.soundOn : ICONS.soundOff}
        </button>
      </div>

      ${confirmBar}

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
              playGentleCue();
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
        if (state.restRunning) {
          syncTimersAfterTransition();
        }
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
    const btn = event.target.closest('[data-w-action]');
    if (!btn) return;
    handleAction(btn.dataset.wAction);
  }

  function onKeyDown(event) {
    if (!state) return;
    if (event.key === 'Escape') {
      handleAction('request-close');
    }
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
