import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProgressActionButton } from './ProgressActionButton.js';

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

  it('draws a different layer for each effect', () => {
    const markup = (['dots', 'bar', 'ring'] as const).map((effect) => {
      const { container, unmount } = render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{ go: true }} />);
      const html = layerOf(container)?.outerHTML ?? '';
      expect(layerOf(container)).toHaveAttribute('data-progress-effect', effect);
      unmount();
      return html;
    });
    expect(markup.every((html) => html !== '')).toBe(true);
    expect(new Set(markup).size).toBe(3);
  });

  it('keeps the layer out of the accessibility tree and out of the pointer path', () => {
    const { container } = render(<ProgressActionButton action="go" label="Go" onAction={idle} actionPending={{ go: true }} />);
    const layer = layerOf(container);
    expect(layer).toHaveAttribute('aria-hidden', 'true');
    expect(layer?.className).toContain('pointer-events-none');
    expect(layer?.className).toContain('absolute');
  });

  it('reports an unknown effect once and falls back to dots', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<ProgressActionButton action="go" label="Go" effect={'confetti-test' as never} onAction={idle} actionPending={{ go: true }} />);
    expect(layerOf(container)).toHaveAttribute('data-progress-effect', 'dots');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('confetti-test');
  });
});
