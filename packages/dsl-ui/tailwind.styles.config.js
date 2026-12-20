import preset, { dslUiContent } from './tailwind-preset.js';

/**
 * Config of the compiled `styles.css` (see src/styles.css). Same preset as a consuming app, scanning only what ships:
 * the component sources, without their tests and stories (a class used only there must not weigh on every page).
 */
/** @type {import('tailwindcss').Config} */
export default {
	presets: [preset],
	content: [...dslUiContent, ...dslUiContent.map((glob) => `!${glob.replace('*.{ts,tsx}', '*.{test,stories,testkit}.{ts,tsx}')}`)],
};
