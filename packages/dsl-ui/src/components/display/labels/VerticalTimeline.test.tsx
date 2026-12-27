import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import { TIMELINE_STATUSES, VerticalTimeline, type TimelineStep } from './VerticalTimeline.js';

const STEPS: TimelineStep[] = [
	{ id: 'upload', title: 'Upload received', status: 'done', info: 'The file arrived complete.' },
	{ id: 'scan', title: 'Scan', status: 'current', description: '3 of 8 pages checked', info: 'Runs once per file.' },
	{ id: 'publish', title: 'Publish', status: 'todo' },
];

beforeEach(() => {
	resetReportedMessages();
});

describe('VerticalTimeline', () => {
	it('lists every step in order with its title, in a named list', () => {
		render(<VerticalTimeline steps={STEPS} />);
		expect(screen.getByRole('list', { name: 'Steps' })).toBeInTheDocument();
		const items = screen.getAllByRole('listitem');
		expect(items).toHaveLength(3);
		expect(items[0]).toHaveTextContent(/^Upload received/);
		expect(items[1]).toHaveTextContent(/^Scan/);
		expect(items[2]).toHaveTextContent(/^Publish/);
	});

	it('names the list from ariaLabel', () => {
		render(<VerticalTimeline steps={STEPS} ariaLabel="Import progress" />);
		expect(screen.getByRole('list', { name: 'Import progress' })).toBeInTheDocument();
	});

	it('writes every status and marks only the current step with aria-current', () => {
		render(<VerticalTimeline steps={STEPS} />);
		const items = screen.getAllByRole('listitem');
		expect(items.map(li => li.getAttribute('data-status'))).toEqual(['done', 'current', 'todo']);
		expect(items.map(li => li.getAttribute('aria-current'))).toEqual([null, 'step', null]);
		expect(within(items[0]!).getByText('Done')).toBeInTheDocument();
		expect(within(items[1]!).getByText('Current')).toBeInTheDocument();
		expect(within(items[2]!).getByText('To do')).toBeInTheDocument();
	});

	it('takes the written statuses from statusLabels, keeping the default of a state it does not name', () => {
		render(<VerticalTimeline steps={STEPS} statusLabels={{ done: 'Finished' }} />);
		const items = screen.getAllByRole('listitem');
		expect(within(items[0]!).getByText('Finished')).toBeInTheDocument();
		expect(within(items[1]!).getByText('Current')).toBeInTheDocument();
	});

	it('shows the description of a step', () => {
		render(<VerticalTimeline steps={STEPS} />);
		expect(screen.getByText('3 of 8 pages checked')).toBeInTheDocument();
	});

	it('gives the info text as the description of a named "i" button, and no button for a step without info', () => {
		render(<VerticalTimeline steps={STEPS} />);
		expect(screen.getByRole('button', { name: 'About: Scan' })).toHaveAccessibleDescription('Runs once per file.');
		expect(screen.getAllByRole('button')).toHaveLength(2);
	});

	it('names the "i" button with infoLabel when given', () => {
		render(<VerticalTimeline steps={STEPS} infoLabel={title => `Help: ${title}`} />);
		expect(screen.getByRole('button', { name: 'Help: Scan' })).toBeInTheDocument();
	});

	it('reaches the "i" buttons with the keyboard, in step order', async () => {
		const user = userEvent.setup();
		render(<VerticalTimeline steps={STEPS} />);
		await user.tab();
		expect(screen.getByRole('button', { name: 'About: Upload received' })).toHaveFocus();
		await user.tab();
		expect(screen.getByRole('button', { name: 'About: Scan' })).toHaveFocus();
	});

	it('draws a distinct marker per state with semantic tokens, never a palette class or a hex value', () => {
		const { container } = render(<VerticalTimeline steps={STEPS} />);
		const markers = Array.from(container.querySelectorAll('[data-part="marker"]'));
		expect(markers).toHaveLength(3);
		expect(new Set(markers.map(marker => marker.className)).size).toBe(3);
		for (const marker of markers) {
			expect(marker.className).not.toMatch(/\b(?:bg|text|border)-(?:red|green|blue|gray|slate|zinc|neutral)-\d{2,3}\b/);
			expect(marker.className).not.toMatch(/#[0-9a-f]{3,8}\b/i);
			expect(marker.className).not.toMatch(/\bdark:/);
		}
	});

	it('draws a connector between steps, none after the last one', () => {
		const { container } = render(<VerticalTimeline steps={STEPS} />);
		expect(container.querySelectorAll('[data-part="connector"]')).toHaveLength(2);
	});

	it('renders nothing and warns once for an empty list', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container, rerender } = render(<VerticalTimeline steps={[]} />);
		rerender(<VerticalTimeline steps={[]} />);
		expect(container).toBeEmptyDOMElement();
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0]![0]).toMatch(/no step given.*non-empty "steps"/);
	});

	it('renders nothing and warns for a value that is not a list', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<VerticalTimeline steps={undefined as unknown as TimelineStep[]} />);
		expect(container).toBeEmptyDOMElement();
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it('shows an unknown status as "To do" and warns once', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<VerticalTimeline steps={[{ id: 'x', title: 'Odd', status: 'weird' as unknown as TimelineStep['status'] }]} />);
		const item = screen.getByRole('listitem');
		expect(item.getAttribute('data-status')).toBe('todo');
		expect(within(item).getByText('To do')).toBeInTheDocument();
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0]![0]).toMatch(/step "x" has status "weird"/);
	});

	it('keeps both steps of a repeated id and warns once', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<VerticalTimeline steps={[{ id: 'a', title: 'First', status: 'done' }, { id: 'a', title: 'Second', status: 'todo' }]} />);
		expect(screen.getAllByRole('listitem')).toHaveLength(2);
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0]![0]).toMatch(/duplicate step id "a"/);
	});
});

describe('VerticalTimeline skipped and unrecorded', () => {
	const steps: TimelineStep[] = [
		{ id: 'a', title: 'Review', status: 'skipped' },
		{ id: 'b', title: 'Audit', status: 'unrecorded' },
	];

	it('writes "Not needed" and "Not recorded" and keeps the status on the item', () => {
		render(<VerticalTimeline steps={steps} />);
		const items = screen.getAllByRole('listitem');
		expect(items[0]).toHaveAttribute('data-status', 'skipped');
		expect(items[0]).toHaveTextContent('Not needed');
		expect(items[1]).toHaveAttribute('data-status', 'unrecorded');
		expect(items[1]).toHaveTextContent('Not recorded');
	});

	it('accepts them without a warning and lets statusLabels rename them', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<VerticalTimeline steps={steps} statusLabels={{ unrecorded: 'Not recorded by this page' }} />);
		expect(screen.getByText('Not recorded by this page')).toBeInTheDocument();
		expect(warn).not.toHaveBeenCalled();
		warn.mockRestore();
	});

	it('does not mark them as the current step', () => {
		render(<VerticalTimeline steps={steps} />);
		for (const item of screen.getAllByRole('listitem')) {
			expect(item).not.toHaveAttribute('aria-current');
		}
	});
});

describe('VerticalTimeline failed status', () => {
	const steps: TimelineStep[] = [
		{ id: 'a', title: 'Upload', status: 'done' },
		{ id: 'b', title: 'Scan', status: 'failed' },
		{ id: 'c', title: 'Publish', status: 'todo' },
	];

	it('writes "Failed" next to the marker and keeps the status on the item, without aria-current', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<VerticalTimeline steps={steps} />);
		const item = screen.getAllByRole('listitem')[1]!;
		expect(item).toHaveAttribute('data-status', 'failed');
		expect(within(item).getByText('Failed')).toBeInTheDocument();
		expect(item).not.toHaveAttribute('aria-current');
		expect(warn).not.toHaveBeenCalled();
	});

	it('draws the failure with the danger tokens and its own icon, distinct from the other states', () => {
		const { container } = render(<VerticalTimeline steps={steps} />);
		const markers = Array.from(container.querySelectorAll('[data-part="marker"]'));
		expect(markers[1]!.className).toContain('border-danger');
		expect(markers[1]!.className).toContain('bg-danger');
		expect(container.querySelector('[data-status="failed"] [data-part="status"]')!.className).toContain('text-danger-text');
		expect(markers[1]!.querySelector('svg')).not.toBeNull();
		expect(new Set(markers.map(marker => marker.className)).size).toBe(3);
	});

	it('lets statusLabels rename it', () => {
		render(<VerticalTimeline steps={steps} statusLabels={{ failed: 'Did not work' }} />);
		expect(screen.getByText('Did not work')).toBeInTheDocument();
	});

	it('names it in the list of allowed statuses of the warning for an unknown status', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<VerticalTimeline steps={[{ id: 'x', title: 'Odd', status: 'weird' as unknown as TimelineStep['status'] }]} />);
		expect(warn.mock.calls[0]![0]).toContain('failed');
	});

	it('has one shared list of statuses that every status of the component comes from', () => {
		expect([...TIMELINE_STATUSES]).toEqual(['done', 'current', 'todo', 'skipped', 'unrecorded', 'failed']);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<VerticalTimeline steps={TIMELINE_STATUSES.map(status => ({ id: status, title: status, status }))} />);
		expect(screen.getAllByRole('listitem').map(li => li.getAttribute('data-status'))).toEqual([...TIMELINE_STATUSES]);
		expect(warn).not.toHaveBeenCalled();
	});
});

describe('VerticalTimeline titleContent', () => {
	it('shows the given content in place of the title text, and keeps the title as the name of the "i" button', () => {
		render(
			<VerticalTimeline
				steps={[{ id: 'a', title: 'Scan', titleContent: <code data-testid="rich">scan-01</code>, status: 'todo', info: 'More' }]}
			/>
		);
		const item = screen.getByRole('listitem');
		expect(within(item).getByTestId('rich')).toHaveTextContent('scan-01');
		expect(item).not.toHaveTextContent(/Scan(?!-)/);
		expect(screen.getByRole('button', { name: 'About: Scan' })).toBeInTheDocument();
	});

	it('shows the title text when no content is given or the content is empty', () => {
		render(
			<VerticalTimeline
				steps={[
					{ id: 'a', title: 'First', status: 'todo' },
					{ id: 'b', title: 'Second', titleContent: null, status: 'todo' },
				]}
			/>
		);
		const items = screen.getAllByRole('listitem');
		expect(items[0]).toHaveTextContent(/^First/);
		expect(items[1]).toHaveTextContent(/^Second/);
	});
});

describe('VerticalTimeline live', () => {
	const before: TimelineStep[] = [
		{ id: 'a', title: 'Upload', status: 'done' },
		{ id: 'b', title: 'Scan', status: 'current' },
		{ id: 'c', title: 'Publish', status: 'todo' },
	];
	const after: TimelineStep[] = [
		{ id: 'a', title: 'Upload', status: 'done' },
		{ id: 'b', title: 'Scan', status: 'failed' },
		{ id: 'c', title: 'Publish', status: 'todo' },
	];

	it('adds no live region and no aria-live by default', () => {
		const { container, rerender } = render(<VerticalTimeline steps={before} />);
		rerender(<VerticalTimeline steps={after} />);
		expect(container.querySelector('[aria-live]')).toBeNull();
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('announces nothing at first render', () => {
		render(<VerticalTimeline steps={before} live />);
		const region = screen.getByRole('status');
		expect(region).toHaveAttribute('aria-live', 'polite');
		expect(region).toBeEmptyDOMElement();
	});

	it('announces only the step whose status changed, never the whole list, and keeps the list itself silent', () => {
		const { rerender } = render(<VerticalTimeline steps={before} live />);
		rerender(<VerticalTimeline steps={after} live />);
		const region = screen.getByRole('status');
		expect(region).toHaveTextContent('Scan: Failed');
		expect(region).not.toHaveTextContent('Upload');
		expect(region).not.toHaveTextContent('Publish');
		expect(screen.getByRole('list')).not.toHaveAttribute('aria-live');
	});

	it('announces with the renamed status label', () => {
		const labels = { failed: 'Did not work' };
		const { rerender } = render(<VerticalTimeline steps={before} live statusLabels={labels} />);
		rerender(<VerticalTimeline steps={after} live statusLabels={labels} />);
		expect(screen.getByRole('status')).toHaveTextContent('Scan: Did not work');
	});

	it('does not announce again when a re-render changes no status', () => {
		const { rerender } = render(<VerticalTimeline steps={before} live />);
		rerender(<VerticalTimeline steps={after} live />);
		const region = screen.getByRole('status');
		const text = region.textContent;
		rerender(<VerticalTimeline steps={after.map(step => ({ ...step }))} live />);
		expect(region.textContent).toBe(text);
	});
});

describe('VerticalTimeline inline code', () => {
	it('renders backtick pieces of the title and the description as code', () => {
		const { container } = render(
			<VerticalTimeline steps={[{ id: 'a', title: 'Run `make`', status: 'todo', description: 'Then `git push`' }]} />
		);
		expect(Array.from(container.querySelectorAll('code')).map(c => c.textContent)).toEqual(['make', 'git push']);
	});
});
