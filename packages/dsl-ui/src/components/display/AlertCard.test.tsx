import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AlertCard } from './AlertCard.js';

afterEach(() => vi.restoreAllMocks());

describe('AlertCard', () => {
	it('draws the title, the message and the actions it is given', () => {
		render(
			<AlertCard title="Backup failed" onClose={() => {}}>
				<p>Disk is full</p>
				<button type="button">Retry</button>
			</AlertCard>,
		);
		expect(screen.getByText('Backup failed')).toBeInTheDocument();
		expect(screen.getByText('Disk is full')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
	});

	it('says the severity in words for screen readers, whatever the tone', () => {
		const words = { info: 'Info', success: 'Success', warning: 'Warning', danger: 'Error' } as const;
		for (const [tone, word] of Object.entries(words)) {
			const { container, unmount } = render(<AlertCard tone={tone as keyof typeof words} title="T" />);
			expect(container.textContent).toContain(`${word}: T`);
			expect(container.firstElementChild).toHaveAttribute('data-tone', tone);
			unmount();
		}
	});

	it('puts no live-region role on the card (the shell owns that) and no name on its role-less root (invalid ARIA); the title is plain text after the severity word', () => {
		const { container } = render(<AlertCard title="Backup failed" tone="danger" />);
		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.queryByRole('status')).toBeNull();
		expect(container.querySelector('[aria-labelledby], [aria-label]')).toBeNull();
		expect((container.firstElementChild as HTMLElement).getAttribute('role')).toBeNull();
		// Reading order: severity word, then the title.
		expect(container.textContent).toContain('Error: Backup failed');
	});

	it('draws a close button named after the title that calls onClose', () => {
		const onClose = vi.fn();
		render(<AlertCard title="Backup failed" onClose={onClose} />);
		fireEvent.click(screen.getByRole('button', { name: 'Close Backup failed' }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('takes the start of the close button name from closeLabel', () => {
		render(<AlertCard title="Backup failed" onClose={() => {}} closeLabel="Fermer" />);
		expect(screen.getByRole('button', { name: 'Fermer Backup failed' })).toBeInTheDocument();
	});

	it('draws no close button without onClose', () => {
		render(<AlertCard title="Backup failed" />);
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('draws meta after the title, in the header', () => {
		render(<AlertCard title="Backup failed" meta="14:05" />);
		const title = screen.getByText(/Backup failed/);
		const meta = screen.getByText('14:05');
		expect(title.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('draws a named progress bar for a fraction', () => {
		render(<AlertCard title="Uploading" progress={0.4} progressLabel="Files" />);
		const bar = screen.getByRole('progressbar', { name: 'Files' });
		expect(bar).toHaveAttribute('aria-valuenow', '0.4');
		expect(bar).toHaveAttribute('aria-valuemax', '1');
	});

	it('draws no bar without progress', () => {
		render(<AlertCard title="Uploading" />);
		expect(screen.queryByRole('progressbar')).toBeNull();
	});

	it('reports a progress outside 0..1 and draws no bar', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<AlertCard title="Uploading" progress={40} />);
		expect(screen.queryByRole('progressbar')).toBeNull();
		expect(warn.mock.calls.flat().join(' ')).toContain('[AlertCard] progress must be a number from 0 to 1');
	});

	it('reports an empty title', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<AlertCard title=" " />);
		expect(warn.mock.calls.flat().join(' ')).toContain('[AlertCard] has no title');
	});

	it('reports an onClose that is not a function and draws no close button', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<AlertCard title="T" onClose={'close' as unknown as () => void} />);
		expect(screen.queryByRole('button')).toBeNull();
		expect(warn.mock.calls.flat().join(' ')).toContain('[AlertCard] onClose must be a function');
	});

	it('draws an unknown tone as info and says so', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<AlertCard tone={'fatal' as unknown as 'info'} title="T" />);
		expect(container.firstElementChild).toHaveAttribute('data-tone', 'info');
		// The icon, the word and the bar follow the fallback.
		expect(container.textContent).toContain('Info: T');
		const message = warn.mock.calls.flat().join(' ');
		expect(message).toContain('[AlertCard] unknown tone "fatal": using "info" instead');
	});

	it('reads the severity word given by severityLabel instead of the English default', () => {
		const { container } = render(<AlertCard tone="danger" severityLabel="Erreur" title="Sauvegarde" />);
		expect(container.textContent).toContain('Erreur: Sauvegarde');
		expect(container.textContent).not.toContain('Error:');
	});

	it('reports a severityLabel that is not a text and keeps the default word', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<AlertCard tone="warning" severityLabel={3 as unknown as string} title="T" />);
		expect(container.textContent).toContain('Warning: T');
		expect(warn.mock.calls.flat().join(' ')).toContain('[AlertCard] severityLabel must be a text; got number');
	});

	it('an empty severityLabel keeps the default word without a report (a YAML key with nothing)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<AlertCard tone="success" severityLabel="" title="T" />);
		expect(container.textContent).toContain('Success: T');
		expect(warn).not.toHaveBeenCalled();
	});
});
