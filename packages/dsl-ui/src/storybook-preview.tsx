import React from 'react';

import { ThemeContext, type ThemeMode } from './context/ThemeContext.js';

// For a Storybook preview of an app that uses dsl-ui (`app-core-cli storybook`, the Storybook of dsl-ui itself):
//   import { themeGlobalTypes, themeInitialGlobals, withTheme } from '@wadeck-app/dsl-ui/storybook-preview';
//   export default { decorators: [withTheme], globalTypes: themeGlobalTypes, initialGlobals: themeInitialGlobals };
// A toolbar switch picks light or dark; the story renders inside the same ThemeContext and `dark` class an app has.

/** The toolbar switch of the preview: light or dark. */
export const themeGlobalTypes = {
	theme: {
		description: 'Theme of the stories',
		toolbar: {
			title: 'Theme',
			icon: 'circlehollow',
			dynamicTitle: true,
			items: [
				{ value: 'light', title: 'Light' },
				{ value: 'dark', title: 'Dark' },
			],
		},
	},
} as const;

/** The theme a story starts in. */
export const themeInitialGlobals = { theme: 'light' } as const;

function asThemeMode(value: unknown): ThemeMode {
	if (value === 'light' || value === 'dark') {
		return value;
	}
	throw new Error(`[dsl-ui/storybook-preview] the theme global is ${JSON.stringify(value)} (expected "light" or "dark"): set \`initialGlobals: themeInitialGlobals\` and \`globalTypes: themeGlobalTypes\` in the preview.`);
}

function ThemeFrame({ theme, children }: { theme: ThemeMode; children: React.ReactNode }) {
	const value = React.useMemo(() => ({ theme, setTheme: () => console.warn('[dsl-ui/storybook-preview] setTheme is the toolbar switch of Storybook here; the call was ignored') }), [theme]);
	React.useLayoutEffect(() => {
		document.documentElement.classList.toggle('dark', theme === 'dark');
	}, [theme]);
	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Storybook decorator: wraps a story in the ThemeContext of dsl-ui with the theme of the toolbar switch. */
export function withTheme(Story: React.ComponentType, context: { globals: Record<string, unknown> }): React.ReactElement {
	return (
		<ThemeFrame theme={asThemeMode(context.globals.theme)}>
			<Story />
		</ThemeFrame>
	);
}
