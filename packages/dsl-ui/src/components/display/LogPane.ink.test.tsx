import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TEXT_TONE_CLASSES } from '@dsl-ui/utils/colors/toneClasses.js';
import { LogPane } from './LogPane.js';

const texts = (): HTMLElement[] => Array.from(screen.getByRole('log').querySelectorAll<HTMLElement>('[data-log-line] .whitespace-pre'));

afterEach(() => {
	vi.restoreAllMocks();
});

describe('LogPane ink', () => {
	it.each(Object.keys(TEXT_TONE_CLASSES) as Array<keyof typeof TEXT_TONE_CLASSES>)('ink %s colours the text of every line with the tone of the other components', (ink) => {
		render(<LogPane lines={['a', 'b']} ink={ink} />);
		expect(texts()).toHaveLength(2);
		for (const text of texts()) {
			expect(text).toHaveClass(TEXT_TONE_CLASSES[ink]);
		}
	});

	it('is not on the prefix', () => {
		render(<LogPane lines={['a']} ink="success" renderLinePrefix={() => 'P'} />);
		expect(screen.getByText('P')).not.toHaveClass(TEXT_TONE_CLASSES.success);
	});

	it('without ink the text keeps no tone class', () => {
		render(<LogPane lines={['a']} />);
		for (const text of texts()) {
			for (const tone of Object.values(TEXT_TONE_CLASSES)) {
				expect(text).not.toHaveClass(tone);
			}
		}
	});

	it('an unknown ink is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<LogPane lines={['a']} ink={'green' as never} />);
		expect(warn.mock.calls.flat().join(' ')).toContain('unknown ink "green"');
		for (const text of texts()) {
			for (const tone of Object.values(TEXT_TONE_CLASSES)) {
				expect(text).not.toHaveClass(tone);
			}
		}
	});
});
