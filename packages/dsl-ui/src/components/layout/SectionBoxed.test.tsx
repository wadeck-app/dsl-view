import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Section } from './sections/Section.js';

describe('Section boxed', () => {
	it('is a plain group by default: no border, no fill', () => {
		render(<Section title="Rules">body</Section>);
		const region = screen.getByRole('region', { name: 'Rules' });
		expect(region.className).not.toContain('border');
		expect(region.className).not.toContain('bg-surface');
	});

	it('draws the section as a bordered, rounded, padded surface with the title row inside', () => {
		render(<Section title="Rules" boxed>body</Section>);
		const region = screen.getByRole('region', { name: 'Rules' });
		for (const name of ['rounded-lg', 'border', 'border-border', 'bg-surface', 'p-4']) {
			expect(region.className.split(' ')).toContain(name);
		}
		expect(region).toContainElement(screen.getByRole('heading', { name: 'Rules' }));
	});

	it('works untitled and keeps `fill` and the id', () => {
		const { container } = render(<Section id="rules" boxed fill>body</Section>);
		const section = container.querySelector('section') as HTMLElement;
		expect(section.id).toBe('rules');
		expect(section.className).toContain('border-border');
		expect(section.className).toContain('flex-col');
	});
});
