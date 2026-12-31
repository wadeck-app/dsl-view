import preset, { dslUiContent } from './tailwind-preset.js';

/**
 * Config of the compiled `styles.css` (see src/styles.css). Same preset and scan paths as a consuming app.
 */
/** @type {import('tailwindcss').Config} */
export default {
	presets: [preset],
	content: [...dslUiContent],
};
