import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Badge } from './labels/Badge.js';
import { Banner } from './feedback/Banner.js';
import { Notice } from './feedback/Notice.js';
import { NoticeRow } from './feedback/NoticeRow.js';

// The meaning of a variant is observable without reading a class: tests of an app assert on data-variant.
describe('data-variant on the variant components', () => {
	it('Badge writes its variant and tone, in the three renderings (plain, link, removable)', () => {
		const { rerender } = render(<Badge label="Ok" variant="success" tone="subtle" />);
		expect(screen.getByText('Ok')).toHaveAttribute('data-variant', 'success');
		expect(screen.getByText('Ok')).toHaveAttribute('data-tone', 'subtle');
		rerender(<Badge label="Ok" variant="danger" href="/x" />);
		expect(screen.getByRole('link')).toHaveAttribute('data-variant', 'danger');
		rerender(<Badge label="Ok" variant="warning" onRemove={() => {}} />);
		expect(screen.getByText('Ok').closest('span')).toHaveAttribute('data-variant', 'warning');
	});

	it('Badge without a variant says default, and an unknown variant says default too (it is drawn as default)', () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const { rerender } = render(<Badge label="A" />);
		expect(screen.getByText('A')).toHaveAttribute('data-variant', 'default');
		rerender(<Badge label="A" variant={'nope' as never} />);
		expect(screen.getByText('A')).toHaveAttribute('data-variant', 'default');
	});

	it('Badge keeps the data attributes of `data` next to it', () => {
		render(<Badge label="K" variant="info" data={{ kind: 'host' }} />);
		expect(screen.getByText('K')).toHaveAttribute('data-kind', 'host');
		expect(screen.getByText('K')).toHaveAttribute('data-variant', 'info');
	});

	it('Banner, Notice and NoticeRow write their variant', () => {
		const { unmount } = render(<Banner variant="danger">Broken</Banner>);
		expect(screen.getByRole('alert')).toHaveAttribute('data-variant', 'danger');
		unmount();
		const second = render(<Notice label="Careful" variant="warning" />);
		expect(screen.getByRole('status')).toHaveAttribute('data-variant', 'warning');
		second.unmount();
		render(<NoticeRow variant="warning" summary="Slow" details="Retrying" />);
		expect(screen.getByRole('listitem')).toHaveAttribute('data-variant', 'warning');
	});

	it('Banner without a variant says info', () => {
		render(<Banner>Hello</Banner>);
		expect(screen.getByRole('status')).toHaveAttribute('data-variant', 'info');
	});
});
