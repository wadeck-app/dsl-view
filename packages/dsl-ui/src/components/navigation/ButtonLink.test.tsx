import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { ButtonLink } from './ButtonLink.js';
import { buttonClasses } from '../controls/buttons/_Button.js';
import { ButtonAction } from '../controls/buttons/ButtonAction.js';

function renderLink(props: Partial<React.ComponentProps<typeof ButtonLink>> = {}) {
	return render(
		<MemoryRouter>
			<ButtonLink to="/logs" label="View logs" {...props} />
		</MemoryRouter>
	);
}

describe('ButtonLink', () => {
	// An anchor, not a button: middle-click and copy-link have to work on a navigation.
	it('renders a link, not a button', () => {
		renderLink();

		expect(screen.getByRole('link', { name: 'View logs' })).toHaveAttribute('href', '/logs');
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('renders a leading icon without displacing the accessible name', () => {
		renderLink({ icon: <svg data-testid="file" /> });

		const link = screen.getByRole('link', { name: 'View logs' });
		expect(link.firstElementChild).toHaveAttribute('data-testid', 'file');
	});

	// The whole point: this cannot drift from Button, because both read the same builder.
	// Three hand-rolled copies of a button-shaped link had already drifted to a different
	// width and corner radius from the ButtonAction sitting beside them.
	it('takes its geometry from the shared button classes', () => {
		renderLink({ variant: 'neutral', size: 'md' });

		expect(screen.getByRole('link').className).toBe(buttonClasses('neutral', 'md'));
	});

	it('matches a ButtonAction of the same size box for box', () => {
		renderLink({ size: 'sm' });
		const linkCls = screen.getByRole('link').className;

		render(<ButtonAction label="Run" size="sm" />);
		const btnCls = screen.getByRole('button').className;

		const box = (cls: string) =>
			cls.split(' ').filter(c => /^(px-|py-|text-(xs|sm)$|border$|rounded)/.test(c)).sort().join(' ');
		expect(box(linkCls)).toBe(box(btnCls));
	});

	it('keeps its label on one line', () => {
		renderLink();

		expect(screen.getByRole('link')).toHaveClass('whitespace-nowrap');
	});

	it('defaults to a secondary md control', () => {
		renderLink();

		expect(screen.getByRole('link').className).toBe(buttonClasses('secondary', 'md'));
	});
});

function Where() {
	return <output data-testid="where">{useLocation().pathname}</output>;
}

describe('ButtonLink variant link', () => {
	// The same look as ButtonAction variant link (text-primary, no padding), underlined at rest because the link sits in running text where colour alone is not enough.
	it('is underlined primary text with no button geometry, sized by the surrounding text', () => {
		renderLink({ variant: 'link' });
		const cls = screen.getByRole('link').className;

		expect(cls).toBe(buttonClasses('link', 'none', '', 'always'));
		expect(cls).toContain('text-primary');
		expect(cls).toContain('underline');
		expect(cls).not.toContain('hover:underline');
		expect(cls).not.toMatch(/(^| )p[xy]-[1-9]/);
		expect(cls).not.toMatch(/(^| )text-(xs|sm)( |$)/);
	});

	it('ignores size: the text around it decides', () => {
		renderLink({ variant: 'link', size: 'sm' });

		expect(screen.getByRole('link').className).toBe(buttonClasses('link', 'none', '', 'always'));
	});

	it('underline=hover gives the ButtonAction look', () => {
		renderLink({ variant: 'link', underline: 'hover' });

		expect(screen.getByRole('link').className).toBe(buttonClasses('link', 'none'));
	});

	it('navigates through the router inside one, as a real anchor', () => {
		render(
			<MemoryRouter>
				<ButtonLink to="/jobs/job-1" label="job-1" variant="link" />
				<Where />
			</MemoryRouter>
		);
		const link = screen.getByRole('link', { name: 'job-1' });

		expect(link).toHaveAttribute('href', '/jobs/job-1');
		// false: the click default (a full page load) was prevented, the router handled it.
		expect(fireEvent.click(link)).toBe(false);
		expect(screen.getByTestId('where')).toHaveTextContent('/jobs/job-1');
	});

	it('is a plain anchor outside any router, without crashing', () => {
		render(<ButtonLink to="/jobs/job-1" label="job-1" variant="link" />);

		expect(screen.getByRole('link', { name: 'job-1' })).toHaveAttribute('href', '/jobs/job-1');
	});

	it('every variant renders outside a router', () => {
		render(<ButtonLink to="/x" label="Go" />);

		expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute('href', '/x');
	});

	it('off: a span announced as off, with no destination, in the link look', () => {
		render(<ButtonLink to="/x" label="Details" variant="link" disabled disabledReason="Not ready" />);
		const off = screen.getByText('Details');

		expect(screen.queryByRole('link')).toBeNull();
		expect(off).toHaveAttribute('aria-disabled', 'true');
		expect(off).toHaveClass('text-primary', 'cursor-not-allowed');
		expect(off).not.toHaveAttribute('href');
	});
});
