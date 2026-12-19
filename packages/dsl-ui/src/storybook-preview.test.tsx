import { render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeContext } from './context/ThemeContext.js';
import { themeGlobalTypes, withTheme } from './storybook-preview.js';

afterEach(() => document.documentElement.classList.remove('dark'));

function Probe() {
	const ctx = React.useContext(ThemeContext);
	return <span data-testid="probe">{ctx === null ? 'no-context' : ctx.theme}</span>;
}

describe('storybook-preview withTheme', () => {
	it('gives the story the ThemeContext with the theme picked in the toolbar, and puts the dark class on <html>', () => {
		render(withTheme(Probe, { globals: { theme: 'dark' } }));
		expect(screen.getByTestId('probe').textContent).toBe('dark');
		expect(document.documentElement.classList.contains('dark')).toBe(true);
	});

	it('light removes the dark class again', () => {
		document.documentElement.classList.add('dark');
		render(withTheme(Probe, { globals: { theme: 'light' } }));
		expect(screen.getByTestId('probe').textContent).toBe('light');
		expect(document.documentElement.classList.contains('dark')).toBe(false);
	});

	it('fails loudly on a theme that is neither light nor dark instead of rendering a third look', () => {
		expect(() => render(withTheme(Probe, { globals: { theme: 'sepia' } }))).toThrow(/sepia/);
	});

	it('exposes the toolbar switch (light and dark) for the preview globalTypes', () => {
		expect(themeGlobalTypes.theme.toolbar.items.map((i) => i.value)).toEqual(['light', 'dark']);
	});
});
