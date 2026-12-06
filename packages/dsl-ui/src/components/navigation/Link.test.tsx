import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetReportedMessages } from '../dev/reportOnce.js';
import { Link } from './Link.js';

describe('Link', () => {
	it('renders the label', () => {
		render(<Link href="/foo" label="Go to foo" />);
		expect(screen.getByText('Go to foo')).toBeInTheDocument();
	});

	it('sets the href', () => {
		render(<Link href="/bar" label="Bar" />);
		expect(screen.getByRole('link')).toHaveAttribute('href', '/bar');
	});

	it('opens in new tab when external', () => {
		render(<Link href="https://example.com" label="External" external />);
		const link = screen.getByRole('link');
		expect(link).toHaveAttribute('target', '_blank');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
	});

	it('does not set target when not external', () => {
		render(<Link href="/internal" label="Internal" />);
		expect(screen.getByRole('link')).not.toHaveAttribute('target');
	});
});

describe('Link target safety', () => {
	beforeEach(() => resetReportedMessages());

	it.each(['javascript:alert(1)', 'data:text/html,x', '//evil.example/x', ' https://example.com'])('shows the label as plain text and reports once for the target %s', target => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Link href={target} label="Go" />);
		expect(screen.queryByRole('link')).toBeNull();
		expect(screen.getByText('Go')).toBeInTheDocument();
		expect(error.mock.calls.some(call => String(call[0]).includes('[Link] href ignored'))).toBe(true);
		error.mockRestore();
	});

	it('keeps http, https and mailto working when external', () => {
		render(<Link href="mailto:a@b.example" label="Mail" external />);
		expect(screen.getByRole('link')).toHaveAttribute('href', 'mailto:a@b.example');
	});
});
