import type { Preview } from '@storybook/react-vite';

import '../src/storybook.css';
import { themeGlobalTypes, themeInitialGlobals, withTheme } from '../src/storybook-preview.js';

const preview: Preview = {
	decorators: [withTheme],
	globalTypes: themeGlobalTypes,
	initialGlobals: themeInitialGlobals,
	parameters: {
		layout: 'padded',
		controls: {
			matchers: {
				color: /(background|color)$/i,
				date: /Date$/i,
			},
		},
	},
};

export default preview;
