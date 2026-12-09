// A badge column cell with an icon per value (`badgeIcon`) and a tooltip per row (`badgeTitle`).
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DataTable } from './DataTable.js';
import type { TableColumn } from './DataTable.js';

type Row = Record<string, unknown>;

const yamlColumns = (cols: Array<Record<string, unknown>>) => cols as unknown as TableColumn<Row>[];
const cell = (text: string): HTMLElement => screen.getByText(text).closest('td') as HTMLElement;
const tooltipOf = (td: HTMLElement): string | null => within(td).queryByRole('tooltip')?.textContent ?? null;

const rows: Row[] = [
	{ id: '1', state: 'completed', reason: 'Finished at 10:30' },
	{ id: '2', state: 'failed', reason: '' },
	{ id: '3', state: 'unknown', reason: 'Not mapped' },
];
const badge = { completed: 'success', failed: 'danger' };

afterEach(() => {
	vi.restoreAllMocks();
});

describe('DataTable badge column: badgeIcon', () => {
	it('draws the icon of the cell value inside its badge, and only there', () => {
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeIcon: { completed: 'check' } }])} />);
		expect(cell('completed').querySelector('svg')).not.toBeNull();
		// mapped to a variant but without an icon: a plain badge
		expect(cell('failed').querySelector('svg')).toBeNull();
		// not mapped to a variant: plain text, no icon even if badgeIcon named it
		expect(cell('unknown').querySelector('svg')).toBeNull();
	});

	it('an unmapped value stays plain text even when badgeIcon lists it', () => {
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeIcon: { unknown: 'check' } }])} />);
		expect(cell('unknown').querySelector('svg')).toBeNull();
	});

	it('reports an unknown icon name once and still shows the badge', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeIcon: { completed: 'not-an-icon-xyz' } }])} />);
		expect(screen.getByText('completed')).toBeInTheDocument();
		expect([...error.mock.calls, ...warn.mock.calls].flat().join('\n')).toContain('not-an-icon-xyz');
	});

	it('reports badgeIcon without badge: it has no effect', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badgeIcon: { completed: 'check' } }])} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('badgeIcon has no effect without badge'));
		expect(cell('completed').querySelector('svg')).toBeNull();
	});

	it('a badgeIcon that is not a map is reported and ignored', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeIcon: 'check' }])} />);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('`badgeIcon` must be a map'));
		expect(cell('completed').querySelector('svg')).toBeNull();
	});

	it('does not leak a prototype member as an icon', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<DataTable rows={[{ id: '1', state: 'constructor' }]} columns={yamlColumns([{ field: 'state', label: 'State', badge: { constructor: 'info' }, badgeIcon: {} }])} />);
		expect(cell('constructor').querySelector('svg')).toBeNull();
		expect(error).not.toHaveBeenCalled();
	});
});

describe('DataTable badge column: badgeTitle', () => {
	it('gives each badge the tooltip filled from its own row', () => {
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeTitle: '{reason}' }])} />);
		expect(tooltipOf(cell('completed'))).toBe('Finished at 10:30');
	});

	it('no tooltip, and no log, for a row whose placeholder has no value', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeTitle: '{reason}' }])} />);
		expect(tooltipOf(cell('failed'))).toBeNull();
		expect(error).not.toHaveBeenCalled();
		expect(warn).not.toHaveBeenCalled();
	});

	it('an unmapped value has no badge, so no badge tooltip', () => {
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeTitle: '{reason}' }])} />);
		expect(tooltipOf(cell('unknown'))).toBeNull();
	});

	it('uses the dsl-ui Tooltip, never a native title attribute', () => {
		const { container } = render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeTitle: '{reason}' }])} />);
		expect(container.querySelector('[title]')).toBeNull();
	});

	it('reports a badgeTitle that is not text and shows no tooltip', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeTitle: 5 }])} />);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('`badgeTitle` must be a text template'));
		expect(tooltipOf(cell('completed'))).toBeNull();
	});

	it('reports badgeTitle without badge: it has no effect', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badgeTitle: '{reason}' }])} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('badgeTitle has no effect without badge'));
	});

	it('icon and tooltip work together', () => {
		render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge, badgeIcon: { completed: 'check' }, badgeTitle: '{reason}' }])} />);
		expect(cell('completed').querySelector('svg')).not.toBeNull();
		expect(tooltipOf(cell('completed'))).toBe('Finished at 10:30');
	});
});

describe('DataTable badge column without the new options', () => {
	it('renders as before: a bare badge, no icon, no tooltip', () => {
		const { container } = render(<DataTable rows={rows} columns={yamlColumns([{ field: 'state', label: 'State', badge }])} />);
		expect(cell('completed').querySelector('svg')).toBeNull();
		expect(container.querySelector('[role="tooltip"]')).toBeNull();
	});
});
