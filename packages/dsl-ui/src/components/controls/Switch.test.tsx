import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch.js';

describe('Switch', () => {
    it('renders switch role', () => {
        render(<Switch checked={false} onChange={vi.fn()} />);
        expect(screen.getByRole('switch')).toBeInTheDocument();
    });

    it('reflects checked state in both directions', () => {
        const { rerender } = render(<Switch checked={true} onChange={vi.fn()} />);
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
        rerender(<Switch checked={false} onChange={vi.fn()} />);
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    });

    it('reports the opposite of the current state on click', () => {
        const handler = vi.fn();
        const { rerender } = render(<Switch checked={false} onChange={handler} />);
        fireEvent.click(screen.getByRole('switch'));
        expect(handler).toHaveBeenLastCalledWith(true);
        rerender(<Switch checked={true} onChange={handler} />);
        fireEvent.click(screen.getByRole('switch'));
        expect(handler).toHaveBeenLastCalledWith(false);
        expect(handler).toHaveBeenCalledTimes(2);
    });

    it('is controlled: it does not flip by itself when the parent keeps the value', () => {
        render(<Switch checked={false} onChange={vi.fn()} />);
        fireEvent.click(screen.getByRole('switch'));
        expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
    });

    it('the label names the switch and clicking the label toggles it', async () => {
        const user = userEvent.setup();
        const handler = vi.fn();
        render(<Switch checked={false} onChange={handler} label="Enable" />);
        expect(screen.getByRole('switch', { name: 'Enable' })).toBeInTheDocument();
        await user.click(screen.getByText('Enable'));
        expect(handler).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('without a label no empty label element is rendered', () => {
        const { container } = render(<Switch checked={false} onChange={vi.fn()} />);
        expect(container.querySelector('span.text-sm')).toBeNull();
    });

    it('toggles from the keyboard with Space', async () => {
        const user = userEvent.setup();
        const handler = vi.fn();
        render(<Switch checked={false} onChange={handler} />);
        screen.getByRole('switch').focus();
        await user.keyboard(' ');
        expect(handler).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('is disabled when disabled prop is set, and then reports nothing', async () => {
        const user = userEvent.setup();
        const handler = vi.fn();
        render(<Switch checked={false} onChange={handler} disabled label="Locked" />);
        expect(screen.getByRole('switch')).toBeDisabled();
        await user.click(screen.getByText('Locked'));
        await user.click(screen.getByRole('switch'));
        expect(handler).not.toHaveBeenCalled();
    });

    // Size is a geometry contract: the thumb travel must equal track width - thumb width - 2px gap.
    it.each([
        ['sm', 'h-6'],
        ['md', 'h-7'],
    ] as const)('%s size: the icon is %s', (size, height) => {
        const { container } = render(<Switch checked={false} onChange={vi.fn()} size={size} />);
        expect(container.querySelector('[role="switch"]')).toHaveClass(height);
        expect(container.querySelector('[role="switch"] svg')).toHaveClass(height);
    });

    // One icon per state, no CSS-drawn track and thumb.
    it('draws ToggleLeft when off and ToggleRight when on, in the accent colour when on', () => {
        const { container, rerender } = render(<Switch checked={false} onChange={vi.fn()} />);
        const icon = () => container.querySelector('[role="switch"] svg')!;
        expect(icon()).toHaveClass('lucide-toggle-left', 'text-muted');
        rerender(<Switch checked={true} onChange={vi.fn()} />);
        expect(icon()).toHaveClass('lucide-toggle-right', 'text-[var(--color-primary-solid)]');
        expect(icon()).toHaveAttribute('aria-hidden', 'true');
    });
});
