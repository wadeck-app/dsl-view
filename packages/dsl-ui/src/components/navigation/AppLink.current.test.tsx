import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { AppLink } from './AppLink.js';
import type { ShellLinkProps } from '../layout/shell/AppShell.js';

describe('AppLink aria-current', () => {
	it('writes aria-current="page" on a router link', () => {
		render(<MemoryRouter><AppLink href="/jobs" aria-current="page">Jobs</AppLink></MemoryRouter>);
		expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page');
	});

	it('writes aria-current="page" on a plain anchor', () => {
		render(<AppLink href="/jobs" aria-current="page">Jobs</AppLink>);
		expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page');
	});

	it('still writes aria-current="true"', () => {
		render(<AppLink href="/jobs" aria-current="true">Jobs</AppLink>);
		expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'true');
	});

	it('takes the props the shell hands to renderLink as they are (no cast)', () => {
		const renderLink = (props: ShellLinkProps) => <AppLink {...props} />;
		render(renderLink({ href: '/jobs', className: '', 'aria-current': 'page', children: 'Jobs' }));
		expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page');
	});
});
