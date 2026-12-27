import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';
import { Card } from '../cards/Card.js';
import { ScrollArea } from './ScrollArea.js';

/*
 * These stories exist to be LOOKED AT, at the scrollbar specifically.
 *
 * The rule: a scrollbar must match the surface it is drawn on, not the app theme. Each story
 * shows the same pane in both themes side by side, so the two can be compared without a toggle -
 * theme.css scopes the dark tokens to `.dark`, so a wrapper is enough to render a dark subtree.
 *
 * Scroll each pane. On Windows and Linux the scrollbar takes layout width and is always visible;
 * on macOS it is an overlay and only appears while scrolling.
 */

const meta: Meta<typeof ScrollArea> = {
	title: 'Layout/ScrollArea',
	component: ScrollArea,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof ScrollArea>;

const lines = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`);

/** Two panes, same markup, one per theme. */
function BothThemes({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div className="space-y-2">
			<p className="text-sm font-medium text-content">{label}</p>
			<div className="grid grid-cols-2 gap-4">
				<div className="bg-bg p-3 rounded border border-border">
					<p className="mb-2 text-xs text-muted">light theme</p>
					{children}
				</div>
				{/* `dark` carries both the tokens and `color-scheme: dark`, exactly as on a real app root. */}
				<div className="dark bg-bg p-3 rounded border border-border">
					<p className="mb-2 text-xs text-muted">dark theme</p>
					{children}
				</div>
			</div>
		</div>
	);
}

/**
 * The default, and the case that must NOT be forced.
 *
 * The panel is drawn from the theme's own surface tokens, so its scrollbar has to follow the
 * theme: light on the white card, dark on the dark one. Pinning `scheme="dark"` here would put a
 * dark scrollbar down a white panel.
 */
export const ThemedPanel: Story = {
	render: () => (
		<BothThemes label="scheme=auto on a themed surface - scrollbar follows the theme">
			<ScrollArea className="h-48 rounded border border-border bg-surface p-3">
				{lines.map(l => <p key={l} className="text-sm text-content">{l}</p>)}
			</ScrollArea>
		</BothThemes>
	),
};

/**
 * The log-pane case: a surface that is dark in both themes.
 *
 * Its tokens are overridden for the subtree, so nothing inside follows the app theme - and the
 * scrollbar must not either. Left on `auto`, the light-theme pane gets a white scrollbar running
 * down a near-black panel, which is the bug this prop exists for.
 */
export const AlwaysDarkPanel: Story = {
	render: () => (
		<BothThemes label="scheme=dark on a panel that is dark in both themes - scrollbar dark in both">
			<ScrollArea
				scheme="dark"
				className="h-48 rounded p-3 bg-[#111827] [--color-content:#e5e7eb]"
			>
				{lines.map(l => <p key={l} className="font-mono text-sm text-content">{l}</p>)}
			</ScrollArea>
		</BothThemes>
	),
};

/** The mirror: a panel that stays light inside a dark theme, e.g. a document or print preview. */
export const AlwaysLightPanel: Story = {
	render: () => (
		<BothThemes label="scheme=light on a panel that is light in both themes">
			<ScrollArea
				scheme="light"
				className="h-48 rounded p-3 bg-white [--color-content:#0f172a]"
			>
				{lines.map(l => <p key={l} className="text-sm text-content">{l}</p>)}
			</ScrollArea>
		</BothThemes>
	),
};

/**
 * The mistake, on purpose, so it is recognisable.
 *
 * `scheme="dark"` on a themed panel. In the light theme this is a dark scrollbar on a white
 * surface - the same class of error as the white-scrollbar-on-black-log it was meant to prevent,
 * just in the other direction. Compare against ThemedPanel.
 */
export const MismatchedOnPurpose: Story = {
	render: () => (
		<BothThemes label="WRONG: scheme=dark forced on a themed surface - look at the light pane">
			<ScrollArea scheme="dark" className="h-48 rounded border border-border bg-surface p-3">
				{lines.map(l => <p key={l} className="text-sm text-content">{l}</p>)}
			</ScrollArea>
		</BothThemes>
	),
};

/** Horizontal, to check the cross axis is genuinely locked rather than merely unused. */
export const HorizontalOnly: Story = {
	render: () => (
		<BothThemes label="axis=horizontal - the vertical axis cannot scroll">
			<ScrollArea axis="horizontal" className="h-24 rounded border border-border bg-surface p-3">
				<div className="flex gap-4 w-[1400px]">
					{Array.from({ length: 20 }, (_, i) => (
						<span key={i} className="text-sm text-content whitespace-nowrap">column {i + 1}</span>
					))}
				</div>
			</ScrollArea>
		</BothThemes>
	),
};

// A pane scrolled to its top or its bottom once mounted, so the thumb can be seen at both extremes without scrolling by hand.
function Scrolled({ to, className, children }: { to: 'top' | 'bottom'; className: string; children: React.ReactNode }) {
	// ScrollArea does not forward a ref: the scroller is the element of this wrapper that carries the data-scroll-area marker (inside a Card it is not the first one).
	const wrapper = React.useRef<HTMLDivElement>(null);
	React.useEffect(() => {
		const el = wrapper.current?.querySelector('[data-scroll-area]');
		if (el instanceof HTMLElement) {
			el.scrollTop = to === 'bottom' ? el.scrollHeight : 0;
		}
	}, [to]);
	return (
		<div ref={wrapper} style={{ display: 'contents' }}>
			<ScrollArea className={className}>{children}</ScrollArea>
		</div>
	);
}

const RADII: Array<{ label: string; cls: string }> = [
	{ label: '0 (rounded-none)', cls: 'rounded-none' },
	{ label: '4 (rounded)', cls: 'rounded' },
	{ label: '8 (rounded-lg)', cls: 'rounded-lg' },
	{ label: '12 (rounded-xl)', cls: 'rounded-xl' },
	{ label: '16 (rounded-2xl)', cls: 'rounded-2xl' },
];

/**
 * The scrollbar track is inset by the radius of the panel it scrolls (`--scroll-radius`, set by every `rounded-*` class), so the thumb
 * never touches a rounded corner and is flush on a square panel.
 *
 * LOOK AT: the thumb at the top of the first row and at the bottom of the second row. Radius 0: the thumb starts at the very top and
 * ends at the very bottom. Larger radius: it stops one radius short of each end, clear of the corner curve. Light and dark side by side.
 * Needs a classic (non-overlay) scrollbar: on macOS enable "Always show scroll bars".
 */
export const ScrollbarRadius: Story = {
	render: () => (
		<div className="space-y-6">
			{(['top', 'bottom'] as const).map(to => (
				<BothThemes key={to} label={`thumb at the ${to} of each panel (radius 0, 4, 8, 12, 16 px)`}>
					<div className="grid grid-cols-5 gap-2">
						{RADII.map(r => (
							<div key={r.cls}>
								<p className="mb-1 text-xs text-muted">{r.label}</p>
								<Scrolled to={to} className={`h-40 border border-border bg-surface p-2 ${r.cls}`}>
									{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}
								</Scrolled>
							</div>
						))}
					</div>
				</BothThemes>
			))}
		</div>
	),
};

/**
 * A square scroller INSIDE a rounded panel inherits the panel radius (the thumb must not be clipped by the panel corner, decision
 * D-scroll-radius). `[--scroll-radius:0px]` on the inner scroller opts out: its thumb is flush, then clipped by the panel if it touches a corner.
 *
 * LOOK AT: left, the inner thumb stays clear of the panel corners; right, with the opt-out, it runs to the very edge.
 */
export const ScrollbarRadiusNested: Story = {
	render: () => (
		<BothThemes label="a square scroller in a rounded-2xl panel: inherits (left) / opt-out [--scroll-radius:0px] (right)">
			<div className="grid grid-cols-2 gap-3">
				{[
					{ label: 'inherits the panel radius', inner: '' },
					{ label: 'opt-out', inner: '[--scroll-radius:0px]' },
				].map(c => (
					<div key={c.label}>
						<p className="mb-1 text-xs text-muted">{c.label}</p>
						<div className="overflow-hidden rounded-2xl border border-border bg-surface">
							<Scrolled to="top" className={`h-40 p-2 ${c.inner}`}>
								{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}
							</Scrolled>
						</div>
					</div>
				))}
			</div>
		</BothThemes>
	),
};

const DENSITIES: Array<{ label: string; zoom: number }> = [
	{ label: 'compact (zoom 0.85)', zoom: 0.85 },
	{ label: 'default (zoom 1)', zoom: 1 },
	{ label: 'comfortable (zoom 1.25)', zoom: 1.25 },
];

const PANELS: Array<{ label: string; render: (to: 'top' | 'bottom') => React.ReactNode }> = [
	{ label: 'square panel', render: to => (
		<div className="border border-border bg-surface"><Scrolled to={to} className="h-32 p-2">{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}</Scrolled></div>
	) },
	{ label: 'rounded-lg panel', render: to => (
		<div className="overflow-hidden rounded-lg border border-border bg-surface"><Scrolled to={to} className="h-32 p-2">{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}</Scrolled></div>
	) },
	{ label: 'Card, padding none', render: to => (
		<Card padding="none"><Scrolled to={to} className="max-h-32 p-2">{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}</Scrolled></Card>
	) },
	{ label: 'Card, padding sm (the scroller takes the padding\'s place)', render: to => (
		<Card padding="sm"><Scrolled to={to} className="max-h-32 p-2">{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}</Scrolled></Card>
	) },
	{ label: 'Card, padding md (idem)', render: to => (
		<Card padding="md"><Scrolled to={to} className="max-h-32 p-2">{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}</Scrolled></Card>
	) },
	{ label: 'Card, padding lg (idem)', render: to => (
		<Card padding="lg"><Scrolled to={to} className="max-h-32 p-2">{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}</Scrolled></Card>
	) },
	{ label: 'Card with a header (no bleed: the scroller is away from the edge)', render: to => (
		<Card padding="md" header="Header"><Scrolled to={to} className="max-h-32 p-2">{lines.map(l => <p key={l} className="text-xs text-content">{l}</p>)}</Scrolled></Card>
	) },
];

/**
 * The scrollbar inset is HALF the radius of the panel the scroller touches (0 when square). A lone ScrollArea in a padded Card takes the place of the
 * padding: it reaches the card edge (1px short of it) and keeps the padding as inner space, so the thumb sits near the card edge like in `padding: none`.
 * Not with a header, footer or ribbon (the scroller would overlap them): then the thumb is away from the edge.
 *
 * LOOK AT: in each density row and each theme, the distance between the thumb and the panel border is the same for the square, rounded and Card panels
 * (except the header card); thumb at the top of the first block and at the bottom of the second. Density is simulated with CSS `zoom`: the shell drives the real one.
 */
export const ScrollbarPanels: Story = {
	render: () => (
		<div className="space-y-6">
			{DENSITIES.flatMap(d => (['top', 'bottom'] as const).map(to => (
				<BothThemes key={`${d.label}-${to}`} label={`${d.label}, thumb at the ${to}`}>
					<div className="grid grid-cols-7 gap-2" style={{ zoom: d.zoom }}>
						{PANELS.map(p => (
							<div key={p.label}>
								<p className="mb-1 text-xs text-muted">{p.label}</p>
								{p.render(to)}
							</div>
						))}
					</div>
				</BothThemes>
			)))}
		</div>
	),
};
