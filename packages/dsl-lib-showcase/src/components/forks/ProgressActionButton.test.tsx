import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PROGRESS_EFFECTS, ProgressActionButton } from './ProgressActionButton.js';

const EXPECTED = [
  'dots', 'dots-1', 'dots-2', 'dots-3',
  'ring', 'ring-1', 'ring-2', 'ring-3',
  'sweep-1', 'sweep-2', 'sweep-3',
  'orbit-1', 'orbit-2', 'orbit-3',
  'orbit-2-1', 'orbit-2-2', 'orbit-2-3', 'orbit-2-4', 'orbit-2-5',
  'sparkle-1', 'sparkle-2', 'sparkle-3', 'sparkle-4', 'sparkle-5', 'sparkle-6', 'sparkle-7', 'sparkle-8', 'sparkle-9', 'sparkle-10',
] as const;

// The two focus families: they draw outside the button box and keep the label readable.
const OUTSIDE = EXPECTED.filter((effect) => effect.startsWith('sparkle-') || effect.startsWith('orbit-2-'));
const SPARKLES = EXPECTED.filter((effect) => effect.startsWith('sparkle-'));
const ORBIT2_VARIANTS = EXPECTED.filter((effect) => effect.startsWith('orbit-2-'));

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

  describe.each(OUTSIDE)('outside family %s', (effect) => {
    const busy = () => render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{ go: true }} />);

    it('never clips: no overflow-hidden on the layer nor on anything inside it', () => {
      const { container } = busy();
      const layer = layerOf(container) as HTMLElement;
      for (const el of [layer, ...Array.from(layer.querySelectorAll<HTMLElement>('*'))]) {
        expect(el.getAttribute('class') ?? '', el.outerHTML).not.toMatch(/overflow-(hidden|clip|auto|scroll)/);
      }
      expect(container.firstElementChild?.className).not.toMatch(/overflow-/);
    });

    it('keeps the label text visible and the button name intact', () => {
      const { container } = busy();
      expect(container.firstElementChild?.className ?? '').not.toContain('text-transparent');
      expect(screen.getByRole('button', { name: 'Go' })).toHaveTextContent('Go');
      expect(layerOf(container)?.textContent).toBe('');
    });

    it('has a calm static answer to reduced motion', () => {
      const { container } = busy();
      expect(layerOf(container)?.querySelector('.motion-reduce\\:block')).not.toBeNull();
    });

    it('takes no room: it is the only added element and it is absolute', () => {
      const { container } = busy();
      expect(container.firstElementChild?.children).toHaveLength(2);
      expect(layerOf(container)?.parentElement).toBe(container.firstElementChild);
    });
  });

  // The layer floats over the page, not over the button: the page ink reads on the page behind a filled AND an outline button,
  // and a rim of the surface colour keeps a particle readable for the moment it still crosses a filled one.
  describe.each(OUTSIDE)('neutral tone of %s', (effect) => {
    it('uses the page ink with a surface rim, no fixed hue', () => {
      const { container } = render(<ProgressActionButton action="go" label="Go" effect={effect} variant="danger-outline" onAction={idle} actionPending={{ go: true }} />);
      const layer = layerOf(container) as HTMLElement;
      expect(layer.className).toContain('text-content');
      const html = layer.outerHTML;
      expect(html).not.toMatch(/amber|yellow|gold|#fbbf24|#fff\b|white|primary|success|danger/i);
      expect(html).toContain('bg-current');
      expect(html).toContain('--fx-rim');
      expect(layer.style.getPropertyValue('--fx-rim')).toContain('var(--color-surface)');
    });
  });

  describe('sparkle family', () => {
    const shapesOf = (effect: string) => {
      const { container, unmount } = render(<ProgressActionButton action="go" label="Go" effect={effect as never} onAction={idle} actionPending={{ go: true }} />);
      const particles = Array.from(layerOf(container)?.querySelectorAll<HTMLElement>('[data-particle]') ?? []);
      const out = { count: particles.length, shapes: new Set(particles.map((p) => p.getAttribute('data-particle'))), flies: new Set(particles.map((p) => p.getAttribute('data-fly'))) };
      unmount();
      return out;
    };

    it('has ten variants', () => {
      expect(SPARKLES).toHaveLength(10);
    });

    it.each(SPARKLES)('%s: draws at least five particles and never a star', (effect) => {
      expect(shapesOf(effect).count).toBeGreaterThanOrEqual(5);
      const { container } = render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{ go: true }} />);
      expect(layerOf(container)?.querySelector('svg')).toBeNull();
      expect(layerOf(container)?.querySelector('[class*="clip-path"]')).toBeNull();
    });

    it('covers round dots, diamonds, lines and rings, and several kinds of trajectory', () => {
      const shapes = new Set<string | null>();
      const flies = new Set<string | null>();
      for (const effect of SPARKLES) {
        const s = shapesOf(effect);
        s.shapes.forEach((x) => shapes.add(x));
        s.flies.forEach((x) => flies.add(x));
      }
      expect([...shapes].sort()).toEqual(['diamond', 'dot', 'line', 'ring']);
      expect([...flies].sort()).toEqual(['fall', 'shoot', 'spiral', 'streak']);
    });

    it('has a different particle count/shape/trajectory signature for most variants', () => {
      const signatures = new Set(
        SPARKLES.map((effect) => {
          const s = shapesOf(effect);
          return JSON.stringify([s.count, [...s.shapes].sort(), [...s.flies].sort()]);
        }),
      );
      expect(signatures.size).toBeGreaterThanOrEqual(8);
    });
  });

  describe('orbit-2 family', () => {
    const riderSizes = (effect: string) => {
      const { container, unmount } = render(<ProgressActionButton action="go" label="Go" effect={effect as never} onAction={idle} actionPending={{ go: true }} />);
      const sizes = Array.from(layerOf(container)?.querySelectorAll<HTMLElement>('[data-rider]') ?? []).map((r) => parseFloat(r.style.width));
      const tracks = Array.from(layerOf(container)?.querySelectorAll<HTMLElement>('[data-track]') ?? []).map((t) => t.className);
      unmount();
      return { sizes, tracks };
    };

    it('has the five variants named orbit-2-1 .. orbit-2-5', () => {
      expect(ORBIT2_VARIANTS).toEqual(['orbit-2-1', 'orbit-2-2', 'orbit-2-3', 'orbit-2-4', 'orbit-2-5']);
    });

    it('orbit-2-1 rides big balls (5 to 8 px) on a track larger than the button, so they stick out', () => {
      const { sizes, tracks } = riderSizes('orbit-2-1');
      expect(Math.max(...sizes)).toBeGreaterThanOrEqual(5);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(8);
      expect(tracks.length).toBeGreaterThan(0);
      for (const cls of tracks) expect(cls).toMatch(/-inset-/);
    });

    it.each(ORBIT2_VARIANTS)('%s: has riders that animate along the path and none is a hidden-motion leftover', (effect) => {
      const { sizes } = riderSizes(effect);
      expect(sizes.length).toBeGreaterThanOrEqual(2);
      const { container } = render(<ProgressActionButton action="go" label="Go" effect={effect} onAction={idle} actionPending={{ go: true }} />);
      for (const rider of Array.from(layerOf(container)?.querySelectorAll<HTMLElement>('[data-rider]') ?? [])) {
        expect(rider.className).toContain('animate-fx-ride');
      }
    });

    it('orbit-2-4 swings its track out and back', () => {
      const { container } = render(<ProgressActionButton action="go" label="Go" effect="orbit-2-4" onAction={idle} actionPending={{ go: true }} />);
      expect(layerOf(container)?.querySelector('[data-track]')?.className).toContain('animate-fx-swing');
    });

    it('orbit-2-5 pulses a halo', () => {
      const { container } = render(<ProgressActionButton action="go" label="Go" effect="orbit-2-5" onAction={idle} actionPending={{ go: true }} />);
      expect(layerOf(container)?.querySelector('[class*="animate-fx-halo"]')).not.toBeNull();
    });
  });

  describe('busyIcon', () => {
    const svgs = (c: HTMLElement) => Array.from(c.querySelectorAll('svg'));
    const spinning = (c: HTMLElement) => svgs(c).filter((s) => (s.getAttribute('class') ?? '').includes('animate-spin'));
    const base = { action: 'go', label: 'Go', icon: 'rocket', effect: 'sparkle-1', onAction: idle } as const;

    it('keep (the default) leaves the icon as it is while busy', () => {
      const rest = render(<ProgressActionButton {...base} actionPending={{}} />);
      const restHtml = svgs(rest.container)[0]?.outerHTML;
      rest.unmount();
      const { container } = render(<ProgressActionButton {...base} actionPending={{ go: true }} />);
      expect(svgs(container)[0]?.outerHTML).toBe(restHtml);
      expect(spinning(container)).toHaveLength(0);
    });

    it('keep, written out, is the same as the default', () => {
      const { container } = render(<ProgressActionButton {...base} busyIcon="keep" actionPending={{ go: true }} />);
      expect(spinning(container)).toHaveLength(0);
    });

    it('loader replaces the icon by a spinning one: same svg count, same size classes, label stays', () => {
      const rest = render(<ProgressActionButton {...base} busyIcon="loader" actionPending={{}} />);
      const restCount = svgs(rest.container).length;
      const restIconClass = svgs(rest.container)[0]?.getAttribute('class') ?? '';
      expect(spinning(rest.container)).toHaveLength(0);
      rest.unmount();
      const { container } = render(<ProgressActionButton {...base} busyIcon="loader" actionPending={{ go: true }} />);
      const layerSvgs = layerOf(container)?.querySelectorAll('svg').length ?? 0;
      expect(svgs(container).length - layerSvgs).toBe(restCount);
      expect(spinning(container)).toHaveLength(1);
      const icon = spinning(container)[0] as SVGElement;
      expect(icon.getAttribute('class')).toContain('motion-reduce:animate-none');
      expect(icon.getAttribute('class')).toContain(restIconClass.split(' ').find((c) => c.startsWith('h-')) ?? 'h-');
      expect(screen.getByRole('button', { name: 'Go' })).toHaveTextContent('Go');
    });

    it('loader stops spinning and gets its icon back when the wait ends', () => {
      const { container, rerender } = render(<ProgressActionButton {...base} busyIcon="loader" actionPending={{ go: true }} />);
      const busyHtml = svgs(container)[0]?.outerHTML;
      rerender(<ProgressActionButton {...base} busyIcon="loader" actionPending={{}} />);
      expect(spinning(container)).toHaveLength(0);
      expect(svgs(container)[0]?.outerHTML).not.toBe(busyHtml);
      expect(svgs(container)).toHaveLength(1);
    });

    it('loader also works for an icon-only button', () => {
      const { container } = render(<ProgressActionButton {...base} iconOnly busyIcon="loader" actionPending={{ go: true }} />);
      expect(spinning(container)).toHaveLength(1);
    });

    it('loader without an icon changes nothing', () => {
      const { container } = render(<ProgressActionButton action="go" label="Go" busyIcon="loader" onAction={idle} actionPending={{ go: true }} />);
      expect(spinning(container)).toHaveLength(0);
    });

    it('an unknown value is reported with the known ones and behaves as keep', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { container } = render(<ProgressActionButton {...base} busyIcon={'spin-me-unknown' as never} actionPending={{ go: true }} />);
      expect(warn).toHaveBeenCalledTimes(1);
      const message = String(warn.mock.calls[0]?.[0]);
      expect(message).toContain('spin-me-unknown');
      expect(message).toContain('keep');
      expect(message).toContain('loader');
      expect(spinning(container)).toHaveLength(0);
      expect(svgs(container).length).toBeGreaterThan(0);
    });
  });
});
