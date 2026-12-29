import { escapeHtml } from './ui.js';

function wrapSvg(label, inner) {
  return `<svg class="ex-svg" viewBox="0 0 300 176" role="img" aria-label="Illustration animée : ${escapeHtml(label)}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}

const ANIMATIONS = {
  'echauffement-epaules': () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <line class="body-limb" x1="144" y1="104" x2="140" y2="150" />
    <line class="body-limb" x1="156" y1="104" x2="160" y2="150" />
    <line class="body-torso" x1="150" y1="58" x2="150" y2="104" />
    <circle class="body-head" cx="150" cy="38" r="11" />
    <circle class="accent-cue" cx="114" cy="66" r="24" />
    <circle class="accent-cue" cx="186" cy="66" r="24" />
    <g class="anim-warmup-arm-l">
      <line class="body-limb" x1="138" y1="66" x2="108" y2="66" />
    </g>
    <g class="anim-warmup-arm-r">
      <line class="body-limb" x1="162" y1="66" x2="192" y2="66" />
    </g>
  `,

  'etirement-haut-corps': () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <g class="anim-stretch-breathe" style="transform-origin: 150px 100px">
      <line class="body-limb" x1="144" y1="104" x2="140" y2="150" />
      <line class="body-limb" x1="156" y1="104" x2="160" y2="150" />
      <line class="body-torso" x1="150" y1="58" x2="150" y2="104" />
      <circle class="body-head" cx="150" cy="38" r="11" />
      <polyline class="body-limb" points="140,64 102,52 94,70" />
      <polyline class="body-limb" points="160,64 198,52 206,70" />
      <path class="accent-cue" d="M104 42 Q150 20 196 42" />
    </g>
  `,

  'etirement-dos': () => `
    <line class="floor" x1="36" y1="148" x2="264" y2="148" />
    <g class="anim-stretch-breathe" style="transform-origin: 150px 134px">
      <polyline class="body-limb" points="78,142 114,142 104,116" />
      <path class="body-torso" d="M106 116 Q142 104 176 128" />
      <circle class="body-head" cx="188" cy="134" r="10" />
      <line class="body-limb" x1="172" y1="130" x2="236" y2="142" />
      <path class="accent-cue" d="M124 94 Q152 86 182 104" />
    </g>
  `,

  pompes: () => `
    <line class="floor" x1="36" y1="148" x2="264" y2="148" />
    <path class="accent-cue" d="M236 86 L236 122 M231 116 L236 123 L241 116" />
    <g class="anim-pushup-body">
      <line class="body-limb" x1="76" y1="142" x2="136" y2="114" />
      <line class="body-torso" x1="136" y1="114" x2="202" y2="86" />
      <circle class="body-head" cx="222" cy="76" r="11" />
    </g>
    <g class="anim-pushup-arm">
      <line class="body-limb" x1="204" y1="88" x2="204" y2="142" />
    </g>
  `,

  'pompes-inclinees': () => `
    <line class="floor" x1="36" y1="150" x2="264" y2="150" />
    <rect class="prop" x="200" y="96" width="52" height="54" rx="4" />
    <path class="accent-cue" d="M180 62 L196 86" />
    <g class="anim-incline-body">
      <line class="body-limb" x1="74" y1="146" x2="128" y2="110" />
      <line class="body-torso" x1="128" y1="110" x2="184" y2="70" />
      <circle class="body-head" cx="198" cy="56" r="11" />
      <line class="body-limb" x1="184" y1="74" x2="212" y2="96" />
    </g>
  `,

  'pompes-declines': () => `
    <line class="floor" x1="36" y1="150" x2="264" y2="150" />
    <rect class="prop" x="42" y="104" width="46" height="46" rx="4" />
    <path class="accent-cue" d="M238 96 L238 128 M233 122 L238 129 L243 122" />
    <g class="anim-decline-body">
      <line class="body-limb" x1="78" y1="104" x2="142" y2="104" />
      <line class="body-torso" x1="142" y1="104" x2="204" y2="106" />
      <circle class="body-head" cx="226" cy="102" r="11" />
    </g>
    <g class="anim-pushup-arm">
      <line class="body-limb" x1="204" y1="108" x2="204" y2="146" />
    </g>
  `,

  'pompes-diamant': () => `
    <line class="floor" x1="36" y1="148" x2="264" y2="148" />
    <polygon class="accent-pulse" points="204,136 213,144 204,152 195,144" />
    <g class="anim-pushup-body">
      <line class="body-limb" x1="76" y1="142" x2="136" y2="114" />
      <line class="body-torso" x1="136" y1="114" x2="202" y2="86" />
      <circle class="body-head" cx="222" cy="76" r="11" />
    </g>
    <g class="anim-pushup-arm">
      <line class="body-limb" x1="204" y1="88" x2="204" y2="138" />
    </g>
  `,

  'dips-chaise': () => `
    <line class="floor" x1="36" y1="150" x2="264" y2="150" />
    <path class="prop" d="M64 150 L64 88 L120 88 L120 150 M64 88 L64 46" />
    <path class="accent-cue" d="M168 78 L168 110 M163 104 L168 111 L173 104" />
    <g class="anim-dip-body">
      <line class="body-limb" x1="118" y1="88" x2="136" y2="74" />
      <line class="body-torso" x1="142" y1="68" x2="142" y2="108" />
      <circle class="body-head" cx="144" cy="48" r="11" />
      <polyline class="body-limb" points="142,108 188,108 214,146" />
    </g>
  `,

  'curls-biceps': () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <line class="body-limb" x1="146" y1="104" x2="140" y2="150" />
    <line class="body-limb-back" x1="154" y1="104" x2="160" y2="150" />
    <line class="body-torso" x1="150" y1="54" x2="150" y2="104" />
    <circle class="body-head" cx="150" cy="34" r="11" />
    <line class="body-limb" x1="152" y1="58" x2="152" y2="86" />
    <path class="accent-cue" d="M186 116 A 38 38 0 0 0 186 64" />
    <g class="anim-curl-forearm">
      <line class="body-limb" x1="152" y1="86" x2="152" y2="120" />
      <rect class="accent-weight" x="145" y="118" width="16" height="10" rx="3" />
    </g>
  `,

  'curls-marteau': () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <line class="body-limb" x1="146" y1="104" x2="140" y2="150" />
    <line class="body-limb-back" x1="154" y1="104" x2="160" y2="150" />
    <line class="body-torso" x1="150" y1="54" x2="150" y2="104" />
    <circle class="body-head" cx="150" cy="34" r="11" />
    <line class="body-limb" x1="152" y1="58" x2="152" y2="86" />
    <path class="accent-cue" d="M186 116 A 38 38 0 0 0 186 64" />
    <g class="anim-curl-forearm">
      <line class="body-limb" x1="152" y1="86" x2="152" y2="120" />
      <rect class="accent-weight" x="148" y="115" width="9" height="16" rx="3" />
    </g>
  `,

  'extensions-triceps': () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <line class="body-limb" x1="146" y1="104" x2="142" y2="150" />
    <line class="body-limb-back" x1="154" y1="104" x2="158" y2="150" />
    <line class="body-torso" x1="150" y1="62" x2="150" y2="104" />
    <circle class="body-head" cx="150" cy="44" r="10" />
    <line class="body-limb" x1="152" y1="66" x2="152" y2="46" />
    <path class="accent-cue" d="M126 30 A 28 28 0 0 1 154 14" />
    <g class="anim-triceps-forearm">
      <line class="body-limb" x1="152" y1="46" x2="152" y2="18" />
      <rect class="accent-weight" x="145" y="12" width="14" height="9" rx="3" />
    </g>
  `,

  'rowing-sac': () => `
    <line class="floor" x1="48" y1="152" x2="252" y2="152" />
    <polyline class="body-limb" points="116,102 126,128 118,148" />
    <polyline class="body-limb-back" points="122,102 134,128 128,148" />
    <line class="body-torso" x1="118" y1="100" x2="174" y2="70" />
    <circle class="body-head" cx="192" cy="60" r="11" />
    <path class="accent-cue" d="M188 126 L176 98" />
    <g class="anim-row-arm">
      <line class="body-limb" x1="170" y1="74" x2="172" y2="118" />
      <rect class="accent-weight" x="161" y="116" width="22" height="16" rx="4" />
    </g>
  `,

  'rowing-unilateral': () => `
    <line class="floor" x1="42" y1="152" x2="258" y2="152" />
    <rect class="prop" x="190" y="96" width="46" height="56" rx="4" />
    <polyline class="body-limb" points="104,104 114,130 106,148" />
    <line class="body-limb-back" x1="114" y1="104" x2="132" y2="148" />
    <line class="body-torso" x1="108" y1="100" x2="170" y2="78" />
    <line class="body-limb-back" x1="170" y1="80" x2="196" y2="96" />
    <circle class="body-head" cx="188" cy="70" r="10.5" />
    <g class="anim-row-arm">
      <line class="body-limb" x1="164" y1="82" x2="162" y2="124" />
      <rect class="accent-weight" x="153" y="122" width="18" height="12" rx="3" />
    </g>
  `,

  superman: () => `
    <line class="floor" x1="36" y1="146" x2="264" y2="146" />
    <path class="accent-cue" d="M222 126 A 30 30 0 0 0 212 98" />
    <path class="accent-cue" d="M74 128 A 28 28 0 0 1 82 104" />
    <g class="anim-superman-back">
      <line class="body-limb" x1="136" y1="138" x2="72" y2="138" />
    </g>
    <g class="anim-superman-front">
      <line class="body-torso" x1="140" y1="138" x2="190" y2="136" />
      <circle class="body-head" cx="206" cy="130" r="10" />
      <line class="body-limb" x1="186" y1="134" x2="236" y2="132" />
    </g>
  `,

  oiseau: () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <line class="body-limb" x1="144" y1="106" x2="138" y2="150" />
    <line class="body-limb" x1="156" y1="106" x2="162" y2="150" />
    <line class="body-torso" x1="150" y1="64" x2="150" y2="106" />
    <circle class="body-head" cx="150" cy="46" r="10" />
    <g class="anim-raise-left">
      <line class="body-limb" x1="138" y1="66" x2="130" y2="112" />
      <circle class="accent-weight" cx="129" cy="115" r="4.5" />
    </g>
    <g class="anim-raise-right">
      <line class="body-limb" x1="162" y1="66" x2="170" y2="112" />
      <circle class="accent-weight" cx="171" cy="115" r="4.5" />
    </g>
    <path class="accent-cue" d="M98 76 A 46 46 0 0 1 116 58" />
    <path class="accent-cue" d="M202 76 A 46 46 0 0 0 184 58" />
  `,

  'elevations-laterales': () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <line class="body-limb" x1="144" y1="104" x2="140" y2="150" />
    <line class="body-limb" x1="156" y1="104" x2="160" y2="150" />
    <line class="body-torso" x1="150" y1="58" x2="150" y2="104" />
    <circle class="body-head" cx="150" cy="38" r="11" />
    <g class="anim-raise-left">
      <line class="body-limb" x1="138" y1="66" x2="132" y2="112" />
      <rect class="accent-weight" x="126" y="110" width="11" height="7" rx="2.5" />
    </g>
    <g class="anim-raise-right">
      <line class="body-limb" x1="162" y1="66" x2="168" y2="112" />
      <rect class="accent-weight" x="163" y="110" width="11" height="7" rx="2.5" />
    </g>
  `,

  'developpe-epaules': () => `
    <line class="floor" x1="56" y1="154" x2="244" y2="154" />
    <line class="body-limb" x1="144" y1="106" x2="140" y2="150" />
    <line class="body-limb" x1="156" y1="106" x2="160" y2="150" />
    <line class="body-torso" x1="150" y1="64" x2="150" y2="106" />
    <circle class="body-head" cx="150" cy="46" r="10.5" />
    <path class="accent-cue" d="M112 52 L112 22 M188 52 L188 22" />
    <g class="anim-press-arms">
      <polyline class="body-limb" points="140,68 122,74 122,52" />
      <polyline class="body-limb" points="160,68 178,74 178,52" />
      <rect class="accent-weight" x="115" y="45" width="14" height="8" rx="3" />
      <rect class="accent-weight" x="171" y="45" width="14" height="8" rx="3" />
    </g>
  `,

  gainage: () => `
    <line class="floor" x1="36" y1="146" x2="264" y2="146" />
    <g class="anim-plank-breath">
      <line class="body-limb" x1="72" y1="142" x2="136" y2="112" />
      <line class="body-torso" x1="136" y1="112" x2="200" y2="104" />
      <circle class="body-head" cx="222" cy="100" r="11" />
      <polyline class="body-limb" points="198,108 198,140 226,140" />
      <line class="accent-pulse anim-core-pulse" x1="132" y1="96" x2="196" y2="88" />
    </g>
  `,

  'gainage-lateral': () => `
    <line class="floor" x1="36" y1="146" x2="264" y2="146" />
    <g class="anim-plank-breath">
      <line class="body-limb" x1="78" y1="142" x2="142" y2="114" />
      <line class="body-torso" x1="142" y1="114" x2="198" y2="88" />
      <circle class="body-head" cx="216" cy="76" r="11" />
      <polyline class="body-limb" points="196,92 198,140 224,140" />
      <line class="body-limb" x1="192" y1="88" x2="192" y2="48" />
      <path class="accent-pulse anim-core-pulse" d="M142 132 L142 122 M137 126 L142 120 L147 126" />
    </g>
  `,

  crunchs: () => `
    <line class="floor" x1="36" y1="146" x2="264" y2="146" />
    <polyline class="body-limb" points="138,138 184,98 220,142" />
    <path class="accent-cue" d="M88 106 A 42 42 0 0 1 116 86" />
    <g class="anim-crunch-torso">
      <line class="body-torso" x1="136" y1="138" x2="86" y2="132" />
      <circle class="body-head" cx="68" cy="126" r="10.5" />
      <polyline class="body-limb" points="96,130 82,110 72,116" />
    </g>
  `,

  'dead-bug': () => `
    <line class="floor" x1="36" y1="146" x2="264" y2="146" />
    <line class="body-torso" x1="112" y1="138" x2="170" y2="138" />
    <circle class="body-head" cx="92" cy="134" r="10.5" />
    <line class="body-limb-back" x1="118" y1="132" x2="118" y2="84" />
    <polyline class="body-limb-back" points="170,134 170,96 206,96" />
    <g class="anim-deadbug-arm">
      <line class="body-limb" x1="118" y1="132" x2="118" y2="84" />
    </g>
    <g class="anim-deadbug-leg">
      <polyline class="body-limb" points="170,134 170,96 208,96" />
    </g>
    <line class="accent-pulse anim-core-pulse" x1="126" y1="144" x2="162" y2="144" />
  `,

  generic: () => `
    <line class="floor" x1="56" y1="152" x2="244" y2="152" />
    <g class="anim-generic-motion">
      <circle class="accent-pulse" cx="150" cy="88" r="28" />
      <circle class="body-head" cx="150" cy="88" r="8" />
      <path class="accent-cue" d="M150 42 L150 26 M150 134 L150 150" />
    </g>
  `,
};

export function renderExerciseVisual(exercise) {
  if (exercise?.illustration) {
    return `<img src="${escapeHtml(exercise.illustration)}" alt="Illustration : ${escapeHtml(exercise.nom)}" loading="eager" />`;
  }
  const key = exercise?.animation && ANIMATIONS[exercise.animation] ? exercise.animation : 'generic';
  return wrapSvg(exercise?.nom || 'Exercice', ANIMATIONS[key]());
}
