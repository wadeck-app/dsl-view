import type { Config } from 'tailwindcss';
// @ts-expect-error - plain JS preset shipped by dsl-ui, no type declarations
import dslUiPreset, { dslUiContent } from '@wadeck-app/dsl-ui/tailwind-preset';

const centered = (rotate: string) => `translate(-50%, -50%) rotate(${rotate})`;

/**
 * Tailwind config of the library's stylesheet (scripts/build-css.ts sets the content globs to absolute paths).
 * The preset owns the colour mapping, the dark-mode selector and the dsl-* keyframes; this file adds only the `fx-*`
 * wait effects of ProgressActionButton.
 */
export default {
  presets: [dslUiPreset],
  content: [
    './src/**/*.{ts,tsx}',
    // Required: Tailwind reads `content` from the top-level config only, so the preset cannot contribute scan paths.
    ...(dslUiContent as string[]),
  ],
  theme: {
    extend: {
      keyframes: {
        // A square centred on its parent turning around the parent's centre (conic borders): the translate is part of every frame.
        'fx-turn': { '0%': { transform: centered('0deg') }, '100%': { transform: centered('360deg') } },
        // Diagonal gloss band (a quarter of the button wide) crossing it, then a short rest.
        'fx-gloss': {
          '0%': { transform: 'translateX(-120%) skewX(-20deg)' },
          '70%, 100%': { transform: 'translateX(420%) skewX(-20deg)' },
        },
        // Feathered column (a third of the button wide) going from one side to the other.
        'fx-pingpong': { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(300%)' } },
        // A light filling the button from the left, then leaving.
        'fx-wipe': {
          '0%': { transform: 'scaleX(0)', opacity: '1' },
          '80%': { transform: 'scaleX(1)', opacity: '1' },
          '100%': { transform: 'scaleX(1)', opacity: '0' },
        },
        'fx-bounce': {
          '0%, 60%, 100%': { transform: 'translateY(0) scale(1)', opacity: '0.55' },
          '30%': { transform: 'translateY(-5px) scale(1.2)', opacity: '1' },
        },
        'fx-wave': {
          '0%, 100%': { transform: 'scale(0.6)', opacity: '0.25' },
          '50%': { transform: 'scale(1.3)', opacity: '1' },
        },
        // Material-like arc: grows, then is eaten from its tail (pathLength is 100).
        'fx-dash': {
          '0%': { strokeDasharray: '2 100', strokeDashoffset: '0' },
          '50%': { strokeDasharray: '65 100', strokeDashoffset: '-20' },
          '100%': { strokeDasharray: '2 100', strokeDashoffset: '-98' },
        },
        // Particles of the sparkle family; --fx-d is the distance along the particle's own x axis (its box is rotated to the direction), --fx-s1 the final scale.
        'fx-shoot': {
          '0%': { transform: 'translateX(0) scale(0.3)', opacity: '0' },
          '15%': { transform: 'translateX(calc(var(--fx-d, 0px) * 0.12)) scale(1)', opacity: '1' },
          '100%': { transform: 'translateX(var(--fx-d, 0px)) scale(var(--fx-s1, 0.3))', opacity: '0' },
        },
        // Same, stretched along the way (the shape is a line).
        'fx-streak': {
          '0%': { transform: 'translateX(0) scaleX(0.2)', opacity: '0' },
          '25%': { transform: 'translateX(calc(var(--fx-d, 0px) * 0.2)) scaleX(1)', opacity: '1' },
          '100%': { transform: 'translateX(var(--fx-d, 0px)) scaleX(0.3)', opacity: '0' },
        },
        // Gravity: the horizontal drift is steady, the fall accelerates (the middle stop is early on the way down).
        'fx-fall': {
          '0%': { transform: 'translate(0, 0) scale(0.4)', opacity: '0' },
          '12%': { transform: 'translate(calc(var(--fx-x, 0px) * 0.1), calc(var(--fx-y, 0px) * 0.03)) scale(1)', opacity: '1' },
          '50%': { transform: 'translate(calc(var(--fx-x, 0px) * 0.55), calc(var(--fx-y, 0px) * 0.2))', opacity: '1' },
          '100%': { transform: 'translate(var(--fx-x, 0px), var(--fx-y, 0px)) scale(0.6)', opacity: '0' },
        },
        // Turns a bit under one lap while it leaves its start (--fx-a0 is the starting angle).
        'fx-spiral': {
          '0%': { transform: 'rotate(var(--fx-a0, 0deg)) translateX(2px) scale(0.3)', opacity: '0' },
          '15%': { transform: 'rotate(calc(var(--fx-a0, 0deg) + 50deg)) translateX(calc(var(--fx-d, 0px) * 0.2)) scale(1)', opacity: '1' },
          '100%': { transform: 'rotate(calc(var(--fx-a0, 0deg) + 330deg)) translateX(var(--fx-d, 0px)) scale(0.3)', opacity: '0' },
        },
        // A ball riding the rounded-rectangle path (offset-path) of its track.
        'fx-ride': { '0%': { offsetDistance: '0%' }, '100%': { offsetDistance: '100%' } },
        // The track leaves the button and comes back: what rides on it swings out of the border and in again.
        'fx-swing': { '0%, 100%': { inset: '-2px' }, '50%': { inset: '-11px' } },
        // A ripple of the ink leaving the border.
        'fx-halo': {
          '0%': { boxShadow: '0 0 0 0 color-mix(in srgb, currentColor 50%, transparent)' },
          '100%': { boxShadow: '0 0 0 9px color-mix(in srgb, currentColor 0%, transparent)' },
        },
        'fx-breathe': { '0%, 100%': { opacity: '0.45' }, '50%': { opacity: '1' } },
      },
      animation: {
        'fx-turn': 'fx-turn 1.4s linear infinite',
        'fx-turn-slow': 'fx-turn 2.6s linear infinite',
        'fx-gloss': 'fx-gloss 1.5s ease-in-out infinite',
        'fx-pingpong': 'fx-pingpong 1.3s ease-in-out infinite alternate',
        'fx-wipe': 'fx-wipe 1.6s cubic-bezier(0.4, 0, 0.2, 1) infinite',
        'fx-bounce': 'fx-bounce 0.9s ease-in-out infinite',
        'fx-wave': 'fx-wave 1.2s ease-in-out infinite',
        'fx-dash': 'fx-dash 1.6s ease-in-out infinite',
        'fx-shoot': 'fx-shoot 1.6s ease-out infinite',
        'fx-streak': 'fx-streak 1.2s ease-in-out infinite',
        'fx-fall': 'fx-fall 1.4s linear infinite',
        'fx-spiral': 'fx-spiral 1.8s ease-out infinite',
        'fx-ride': 'fx-ride 2.4s linear infinite',
        'fx-swing': 'fx-swing 1.4s ease-in-out infinite',
        'fx-halo': 'fx-halo 1.4s ease-out infinite',
        'fx-breathe': 'fx-breathe 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
