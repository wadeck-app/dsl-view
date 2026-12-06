import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { ExternalSvgLink } from './ExternalSvgLink.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

describe('ExternalSvgLink', () => {
	let errors: ReturnType<typeof vi.spyOn>;
	beforeEach(() => {
		resetReportedMessages();
		errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	});
	afterEach(() => {
		errors.mockRestore();
	});

	it('wraps the shape in an anchor of the svg namespace, in a new tab, without opener access', () => {
		render(
			<svg>
				<ExternalSvgLink href="https://example.com/a" label="Run 7">
					<rect data-testid="mark" width={4} height={4} />
				</ExternalSvgLink>
			</svg>
		);
		const link = screen.getByRole('link');
		expect(link.namespaceURI).toBe(SVG_NS);
		expect(link).toHaveAttribute('href', 'https://example.com/a');
		expect(link).toHaveAttribute('target', '_blank');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
		expect(link).toContainElement(screen.getByTestId('mark'));
	});

	it('stays inside the svg it was drawn in', () => {
		const { container } = render(
			<svg>
				<ExternalSvgLink href="https://example.com" label="Run 7">
					<rect width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(container.querySelector('svg > a')).not.toBeNull();
	});

	it('says in its accessible name that the page is external', () => {
		render(
			<svg>
				<ExternalSvgLink href="https://example.com" label="Run 7">
					<rect width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(screen.getByRole('link', { name: 'Run 7 (opens an external page)' })).toBeInTheDocument();
	});

	it('shows a keyboard focus ring: an svg anchor has no outline of its own to rely on', () => {
		render(
			<svg>
				<ExternalSvgLink href="https://example.com" label="Run 7">
					<rect width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(screen.getByRole('link').getAttribute('class')).toContain('focus-visible:outline');
	});

	it('accepts a mailto: target', () => {
		render(
			<svg>
				<ExternalSvgLink href="mailto:a@b.c" label="Mail">
					<rect width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(screen.getByRole('link')).toHaveAttribute('href', 'mailto:a@b.c');
	});

	it.each(['javascript:alert(1)', '/local/path', 'relative', ' https://example.com'])('draws the shape without a link, and reports once, for the target %s', href => {
		const view = render(
			<svg>
				<ExternalSvgLink href={href} label="X">
					<rect data-testid="mark" width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(screen.queryByRole('link')).toBeNull();
		expect(screen.getByTestId('mark')).toBeInTheDocument();
		expect(errors).toHaveBeenCalledTimes(1);
		expect(String(errors.mock.calls[0]![0])).toContain('[ExternalSvgLink] href ignored');
		// Rendered again: the same mistake is not reported a second time.
		view.rerender(
			<svg>
				<ExternalSvgLink href={href} label="X">
					<rect data-testid="mark" width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(errors).toHaveBeenCalledTimes(1);
	});

	it.each([undefined, ''])('draws the shape without a link and without a report for the target %s', href => {
		render(
			<svg>
				<ExternalSvgLink href={href as never} label="X">
					<rect data-testid="mark" width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(screen.queryByRole('link')).toBeNull();
		expect(screen.getByTestId('mark')).toBeInTheDocument();
		expect(errors).not.toHaveBeenCalled();
	});

	it.each([undefined, '', '   ', 42])('draws the shape without a link and reports the label %s: a link with no name is not allowed', label => {
		render(
			<svg>
				<ExternalSvgLink href="https://example.com" label={label as never}>
					<rect data-testid="mark" width={1} height={1} />
				</ExternalSvgLink>
			</svg>
		);
		expect(screen.queryByRole('link')).toBeNull();
		expect(screen.getByTestId('mark')).toBeInTheDocument();
		expect(errors.mock.calls.some((call: unknown[]) => String(call[0]).includes('[ExternalSvgLink] label'))).toBe(true);
	});
});
