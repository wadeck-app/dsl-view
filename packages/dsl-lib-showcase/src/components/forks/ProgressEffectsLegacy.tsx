import React from 'react';

import type { ProgressEffect } from './ProgressActionButton.js';

/**
 * The dots, ring and sweep wait effects of ProgressActionButton, drawn over the label (the button text gives way to the dots and rings). Split from
 * ProgressActionButton so that each file of the fork stays under the size limit; the effects are kept, not shown on the showcase page for now.
 *
 * @fork
 * @upstream ProgressActionButton
 * @lacks an effect drawn by a wrapper over the button; dsl-ui draws its effects inside the button
 * @considered ActionButton, ButtonAction
 */
export type LegacyEffectName = Extract<ProgressEffect, `dots${string}` | `ring${string}` | `sweep-${number}`>;

const BASE = 'pointer-events-none absolute inset-0 rounded-md';
const DIM = `${BASE} flex items-center justify-center bg-black/30 text-white`;

export function LegacyEffect({ effect }: { effect: LegacyEffectName }) {
  switch (effect) {
  case 'dots':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={`${DIM} gap-1`}>
        {[0, 160, 320].map((delay) => (
          <span key={delay} className="h-1.5 w-1.5 rounded-full bg-current animate-dsl-dot motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
    );
  case 'dots-1':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={`${DIM} gap-1.5`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-2 w-2 rounded-full bg-current animate-fx-bounce motion-reduce:animate-none" style={{ animationDelay: `${-0.9 + i * 0.14}s` }} />
        ))}
      </span>
    );
  case 'dots-2':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={`${DIM} gap-1`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-1.5 w-1.5 rounded-full bg-current animate-fx-wave motion-reduce:animate-none" style={{ animationDelay: `${-1.2 + i * 0.12}s` }} />
        ))}
      </span>
    );
  case 'dots-3':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
        <span className="relative h-5 w-5 animate-spin motion-reduce:animate-none" style={{ animationDuration: '1.1s' }}>
          <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-current" />
          <span className="absolute bottom-0.5 left-0.5 h-1.5 w-1.5 rounded-full bg-current opacity-70" />
          <span className="absolute bottom-0.5 right-0.5 h-1 w-1 rounded-full bg-current opacity-40" />
        </span>
      </span>
    );
  case 'ring':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" className="h-4 w-4">
          <circle cx="12" cy="12" r="9" stroke="currentColor" opacity="0.25" />
          <g className="origin-center animate-spin motion-reduce:animate-none">
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" />
          </g>
        </svg>
      </span>
    );
  case 'ring-1':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
        <span
          className="h-5 w-5 rounded-full animate-spin motion-reduce:animate-none"
          style={{
            animationDuration: '0.9s',
            background: 'conic-gradient(from 0deg, transparent 0%, currentColor 100%)',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
            WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
          }}
        />
      </span>
    );
  case 'ring-2':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
        <span className="relative flex h-6 w-6 items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-white/90 border-t-transparent animate-spin motion-reduce:animate-none" style={{ animationDuration: '1.2s' }} />
          <span className="h-3 w-3 rounded-full border-2 border-white/70 border-b-transparent animate-spin motion-reduce:animate-none" style={{ animationDuration: '0.8s', animationDirection: 'reverse' }} />
        </span>
      </span>
    );
  case 'ring-3':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" className="h-5 w-5 animate-spin motion-reduce:animate-none" style={{ animationDuration: '2s' }}>
          <circle cx="12" cy="12" r="9" stroke="currentColor" opacity="0.2" />
          <circle cx="12" cy="12" r="9" pathLength={100} stroke="currentColor" strokeDasharray="30 100" className="animate-fx-dash motion-reduce:animate-none" />
        </svg>
      </span>
    );
  case 'sweep-1':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} overflow-hidden bg-black/10`}>
        <span
          className="absolute inset-y-0 left-0 w-1/4 animate-fx-gloss motion-reduce:animate-none motion-reduce:hidden"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55) 50%, transparent)', animationDelay: '-0.4s' }}
        />
      </span>
    );
  case 'sweep-2':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} overflow-hidden bg-black/15`}>
        <span
          className="absolute inset-y-0 left-0 w-1/3 animate-fx-pingpong blur-[6px] motion-reduce:animate-none motion-reduce:hidden"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7) 50%, transparent)', animationDelay: '-0.5s' }}
        />
      </span>
    );
  case 'sweep-3':
    return (
      <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} overflow-hidden`}>
        <span
          className="absolute inset-0 origin-left animate-fx-wipe motion-reduce:animate-none"
          style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0.05), rgba(255,255,255,0.28) 80%, rgba(255,255,255,0.7))', animationDelay: '-0.3s' }}
        />
      </span>
    );
  }
}
