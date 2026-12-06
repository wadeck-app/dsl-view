import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RangeNav, rangeKeyHandler, rangeKeyStep } from './RangeNav.js';

const mid = { label: 'Mar 3 - Mar 9', atStart: false, atEnd: false };

describe('RangeNav', () => {
    it('shows the range and the three buttons in order, in a group named after the noun', () => {
        render(<RangeNav {...mid} onShift={vi.fn()} onLatest={vi.fn()} noun="week" />);
        expect(screen.getByRole('group', { name: 'Move by week' })).toBeInTheDocument();
        expect(screen.getAllByRole('button').map((b) => b.textContent)).toStrictEqual(['Previous', 'Next', 'Latest']);
        expect(screen.getByText('Mar 3 - Mar 9')).toHaveAttribute('aria-live', 'polite');
    });

    it('defaults the noun to "range"', () => {
        render(<RangeNav {...mid} onShift={vi.fn()} />);
        expect(screen.getByRole('group', { name: 'Move by range' })).toBeInTheDocument();
    });

    it('calls onShift with -1 for Previous and 1 for Next, and onLatest for Latest', () => {
        const onShift = vi.fn();
        const onLatest = vi.fn();
        render(<RangeNav {...mid} onShift={onShift} onLatest={onLatest} />);
        fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        fireEvent.click(screen.getByRole('button', { name: 'Latest' }));
        expect(onShift.mock.calls).toStrictEqual([[-1], [1]]);
        expect(onLatest).toHaveBeenCalledTimes(1);
    });

    it('does not draw Latest without onLatest', () => {
        render(<RangeNav {...mid} onShift={vi.fn()} />);
        expect(screen.queryByRole('button', { name: 'Latest' })).toBeNull();
        expect(screen.getAllByRole('button')).toHaveLength(2);
    });

    it('disables Previous at the start and nothing else', () => {
        render(<RangeNav {...mid} atStart onShift={vi.fn()} onLatest={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Latest' })).toBeEnabled();
    });

    it('disables Next and Latest at the end and nothing else', () => {
        render(<RangeNav {...mid} atEnd onShift={vi.fn()} onLatest={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Latest' })).toBeDisabled();
    });

    it('does not call a callback of a disabled button', () => {
        const onShift = vi.fn();
        render(<RangeNav label="x" atStart atEnd onShift={onShift} onLatest={onShift} />);
        screen.getAllByRole('button').forEach((b) => fireEvent.click(b));
        expect(onShift).not.toHaveBeenCalled();
    });

    it('explains each disabled button with the noun, and gives no reason when enabled', () => {
        render(<RangeNav label="x" atStart atEnd onShift={vi.fn()} onLatest={vi.fn()} noun="month" />);
        expect(screen.getByText('This is the first month.')).toBeInTheDocument();
        expect(screen.getByText('This is the last month.')).toBeInTheDocument();
        expect(screen.getByText('You are on the latest month.')).toBeInTheDocument();
    });

    it('has no reason text when nothing is disabled', () => {
        render(<RangeNav {...mid} onShift={vi.fn()} onLatest={vi.fn()} />);
        expect(screen.queryByRole('tooltip')).toBeNull();
    });
});

describe('rangeKeyStep', () => {
    it('maps the arrows to a step and every other key to 0', () => {
        expect(rangeKeyStep('ArrowLeft')).toBe(-1);
        expect(rangeKeyStep('ArrowRight')).toBe(1);
        for (const k of ['ArrowUp', 'Enter', 'a', '']) {
            expect(rangeKeyStep(k)).toBe(0);
        }
    });
});

describe('rangeKeyHandler', () => {
    const press = (handler: ReturnType<typeof rangeKeyHandler>, init: Partial<React.KeyboardEvent<HTMLElement>>) => {
        const e = { key: 'ArrowRight', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, preventDefault: vi.fn(), ...init } as unknown as React.KeyboardEvent<HTMLElement>;
        handler(e);
        return e;
    };

    it('shifts by the arrow and prevents the default', () => {
        const onShift = vi.fn();
        const h = rangeKeyHandler({ atStart: false, atEnd: false }, onShift);
        const left = press(h, { key: 'ArrowLeft' });
        const right = press(h, { key: 'ArrowRight' });
        expect(onShift.mock.calls).toStrictEqual([[-1], [1]]);
        expect(left.preventDefault).toHaveBeenCalled();
        expect(right.preventDefault).toHaveBeenCalled();
    });

    it('swallows a step that would leave the range, in each direction separately', () => {
        const onShift = vi.fn();
        const h = rangeKeyHandler({ atStart: true, atEnd: false }, onShift);
        const left = press(h, { key: 'ArrowLeft' });
        expect(onShift).not.toHaveBeenCalled();
        expect(left.preventDefault).toHaveBeenCalled();
        press(h, { key: 'ArrowRight' });
        expect(onShift).toHaveBeenCalledWith(1);
        const end = rangeKeyHandler({ atStart: false, atEnd: true }, onShift);
        press(end, { key: 'ArrowRight' });
        expect(onShift).toHaveBeenCalledTimes(1);
    });

    it('leaves other keys and modified keys alone', () => {
        const onShift = vi.fn();
        const h = rangeKeyHandler({ atStart: false, atEnd: false }, onShift);
        const other = press(h, { key: 'a' });
        expect(other.preventDefault).not.toHaveBeenCalled();
        for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
            const e = press(h, { key: 'ArrowRight', [mod]: true });
            expect(e.preventDefault).not.toHaveBeenCalled();
        }
        expect(onShift).not.toHaveBeenCalled();
    });

    it('leaves every key alone without a range', () => {
        const onShift = vi.fn();
        const e = press(rangeKeyHandler(null, onShift), { key: 'ArrowLeft' });
        expect(e.preventDefault).not.toHaveBeenCalled();
        expect(onShift).not.toHaveBeenCalled();
    });
});
