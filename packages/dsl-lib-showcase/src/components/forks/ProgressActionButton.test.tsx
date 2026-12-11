import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_EFFECTS, ProgressActionButton } from './ProgressActionButton.js';

const EXPECTED = [
  'dots', 'dots-1', 'dots-2', 'dots-3',
  'ring', 'ring-1', 'ring-2', 'ring-3',
  'sweep-1', 'sweep-2', 'sweep-3',
  'orbit-1', 'orbit-2', 'orbit-3',
  'sparkle-1', 'sparkle-2', 'sparkle-3',
] as const;

const LAYER = '[data-progress-effect]';
const idle = () => Promise.resolve();

function layerOf(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(LAYER);
}

describe('ProgressActionButton', () => {
  it('draws no layer at rest', () => {
    const { container } = render(<ProgressActionButton action="go" label="Go" onAction={idle} actionPending={{}} />);
    expect(layerOf(container)).toBeNull();
  });

  it('draws the layer on the very render that is busy', () => {
    const { container } = render(<ProgressActionButton action="go" label="Go" onAction={idle} actionPending={{ go: true }} />);
    expect(layerOf(container)).not.toBeNull();
  });

  it('draws the layer on the click render, before the action settles', () => {
    const onAction = vi.fn(() => new Promise<void>(() => {}));
    const { container } = render(<ProgressActionButton action="go" label="Go" onAction={onAction} actionPending={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(layerOf(container)).not.toBeNull();
  });

  it('is busy and not clickable while the action runs', () => {
    const onAction = vi.fn(idle);
    render(<ProgressActionButton action="go" label="Go" onAction={onAction} actionPending={{ go: true }} />);
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(button);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('ignores the pending flag of another action', () => {
    const { container } = render(<ProgressActionButton action="go" label="Go" onAction={idle} actionPending={{ other: true }} />);
    expect(layerOf(container)).toBeNull();
  });

  it('offers exactly the documented effects', () => {
    expect([...PROGRESS_EFFECTS]).toEqual(EXPECTED);
  });

  describe.each(EXPECTED)('effect %s', (effect) => {
    const props = { action: 'go', label: 'Go', effect, onAction: idle } as const;

    it('draws its own layer while busy', () => {
      const { container } = render(<ProgressActionButton {...props} actionPending={{ go: true }} />);
      expect(layerOf(container)).toHaveAttribute('data-progress-effect', effect);
    });

    it('draws nothing at rest', () => {
      const { container } = render(<ProgressActionButton {...props} actionPending={{}} />);
      expect(layerOf(container)).toBeNull();
    });

    it('draws its layer on the click render', () => {
      const { container } = render(<ProgressActionButton {...props} onAction={() => new Promise<void>(() => {})} actionPending={{}} />);
      fireEvent.click(screen.getByRole('button', { name: 'Go' }));
      expect(layerOf(container)).toHaveAttribute('data-progress-effect', effect);
    });

    it('is hidden from assistive tech, never in the pointer path, never in the layout', () => {
      const { container } = render(<ProgressActionButton {...props} actionPending={{ go: true }} />);
      const layer = layerOf(container);
      expect(layer).toHaveAttribute('aria-hidden', 'true');
      expect(layer?.className).toContain('pointer-events-none');
      expect(layer?.className).toContain('absolute');
    });

    it('answers motion-reduce: no moving element keeps running', () => {
      const { container } = render(<ProgressActionButton {...props} actionPending={{ go: true }} />);
      const animated = Array.from(container.querySelectorAll<HTMLElement>('[class*="animate-fx-"], [class*="animate-spin"]'));
      for (const el of animated) {
        const cls = el.getAttribute('class') ?? '';
        expect(cls.includes('motion-reduce:animate-none') || cls.includes('motion-reduce:hidden'), cls).toBe(true);
      }
    });
  });

  // A dots or ring layer sits where the label is: the label gives way to it (still the accessible name), as the dsl-ui dots and ring do.
  it.each(EXPECTED.filter((effect) => effect.startsWith('dots') || effect.startsWith('ring')))('%s: the label is transparent while busy, and not at rest', (effect) => {
    const busy = render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{ go: true }} />);
    expect(busy.container.firstElementChild?.className).toContain('[&>button]:text-transparent');
    busy.unmount();
    const rest = render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{}} />);
    expect(rest.container.firstElementChild?.className ?? '').not.toContain('text-transparent');
  });

  it.each(EXPECTED.filter((effect) => !effect.startsWith('dots') && !effect.startsWith('ring')))('%s: the label stays visible while busy', (effect) => {
    const { container } = render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{ go: true }} />);
    expect(container.firstElementChild?.className ?? '').not.toContain('text-transparent');
  });

  it('draws a different layer for each effect', () => {
    const markup = new Set(
      EXPECTED.map((effect) => {
        const { container, unmount } = render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{ go: true }} />);
        const html = layerOf(container)?.outerHTML ?? '';
        unmount();
        return html;
      }),
    );
    expect(markup.size).toBe(EXPECTED.length);
  });

    it('reports an unknown effect once and falls back to dots', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<ProgressActionButton action="go" label="Go" effect={'confetti-test' as never} onAction={idle} actionPending={{ go: true }} />);
    expect(layerOf(container)).toHaveAttribute('data-progress-effect', 'dots');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('confetti-test');
  });
});
