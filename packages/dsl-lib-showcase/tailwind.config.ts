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
        'fx-twinkle': {
          '0%, 100%': { transform: 'scale(0) rotate(0deg)', opacity: '0' },
          '35%': { transform: 'scale(1) rotate(45deg)', opacity: '1' },
          '70%': { transform: 'scale(0.2) rotate(90deg)', opacity: '0' },
        },
        'fx-glint': {
          '0%, 40%, 100%': { transform: 'scale(0.2)', opacity: '0' },
          '12%': { transform: 'scale(1)', opacity: '1' },
        },
        'fx-rise': {
          '0%': { transform: 'translate(0, 3px) scale(0.4)', opacity: '0' },
          '20%': { transform: 'translate(calc(var(--fx-dx, 0px) * 0.3), -2px) scale(1)', opacity: '1' },
          '100%': { transform: 'translate(var(--fx-dx, 0px), -20px) scale(0.3)', opacity: '0' },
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
        'fx-twinkle': 'fx-twinkle 1.6s ease-in-out infinite',
        'fx-glint': 'fx-glint 1.8s ease-out infinite',
        'fx-rise': 'fx-rise 1.5s ease-out infinite',
        'fx-breathe': 'fx-breathe 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
