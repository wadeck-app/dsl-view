import { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { LayoutDashboard, ListChecks, Cpu, Settings, Info } from 'lucide-react';
import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { AppShell, MENU_VARIANT_AB_OPTIONS, type ShellItem, type ShellMenu, type ShellMenuVariant } from './AppShell.js';
import { AccentScope } from '../scopes/AccentScope.js';
import { ThemeScope } from '../scopes/ThemeScope.js';
import { AbDock, type AbTest } from '@dsl-ui/components/dev/AbDock.js';
import { useAbTest } from '@dsl-ui/components/dev/useAbTest.js';
import { InitialsTile } from '@dsl-ui/components/display/images/InitialsTile.js';
import { initialsOf } from '@dsl-ui/components/display/images/initials.js';

const meta: Meta<typeof AppShell> = {
	title: 'Layout/AppShell',
	component: AppShell,
	parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj<typeof AppShell>;

const MODULES = [
	{ id: 'queue', title: 'Queue', color: '#0d9488' },
	{ id: 'orchestrator', title: 'Orchestrator', color: '#7c3aed' },
	{ id: 'audit-log', title: 'Audit log', color: '#e11d48' },
];

function tabs(currentId: string): ShellItem[] {
	return MODULES.map((m) => ({
		id: m.id,
		label: m.title,
		href: `#/${m.id}`,
		icon: <InitialsTile text={initialsOf(m.title)} color={m.color} />,
		current: m.id === currentId ? 'true' : undefined,
	}));
}

const MENU: ShellMenu = {
	title: 'Queue',
	label: 'Queue pages',
	items: [
		{ id: 'overview', label: 'Overview', href: '#/queue', current: 'page' },
		{ id: 'jobs', label: 'Jobs', href: '#/queue/jobs' },
		{ id: 'workers', label: 'Workers', href: '#/queue/workers' },
	],
};

function Page() {
	return (
		<div className="p-6 text-content">
			<h1 className="text-xl font-semibold">Queue overview</h1>
			<p className="mt-2 text-muted">The page content goes here.</p>
		</div>
	);
}

/** Plain links, no router: the host decides what is current. The skip link appears on the first Tab. */
export const Basic: Story = {
	render: () => (
		<AppShell brand="my-app" tabs={tabs('queue')} tabsLabel="Modules" menu={MENU} skipLabel="Skip to content" actions={<span className="text-sm text-muted">actions</span>}>
			<Page />
		</AppShell>
	),
};

/**
 * The rail look: the current entry has neutral text on a grey fill and a 3px bar on its inner edge, under the tab and on the
 * left of the row. The bar is the theme accent (`--color-primary`), here recolored by AccentScope (the host does it per module
 * with `useRootAccent`). Square corners, no glow; the pill of a current entry is on the surface.
 */
export const AccentBar: Story = {
	render: () => (
		<AccentScope color="#0284c7">
			<AppShell brand="my-app" tabs={tabs('queue').map((t) => ({ ...t, badge: t.current ? 5 : undefined }))} tabsLabel="Modules" menu={{ ...MENU, items: MENU.items.map((item, i) => ({ ...item, badge: i === 0 ? 3 : undefined })) }}>
				<Page />
			</AppShell>
		</AccentScope>
	),
};

/** Same data under each theme: every color is a token, so nothing else changes (the rail look: fill, bar, pill). */
export const LightAndDark: Story = {
	render: () => (
		<div className="flex flex-col">
			{(['light', 'dark'] as const).map((theme) => (
				<ThemeScope key={theme} theme={theme} surface="panel">
					<div className="h-80">
						<AppShell brand={`${theme} theme`} tabs={tabs('orchestrator')} tabsLabel={`Modules (${theme})`} menu={{ ...MENU, label: `Queue pages (${theme})` }}>
							<Page />
						</AppShell>
					</div>
				</ThemeScope>
			))}
		</div>
	),
};

const MANY = Array.from({ length: 16 }, (_, i) => ({ id: `m${i}`, title: `Module ${i + 1}`, color: ['#0d9488', '#7c3aed', '#e11d48', '#0284c7'][i % 4]! }));

/** More tabs than the bar can hold: the current one (the 12th) is scrolled into view and `moreLabel` lists the cut-off tabs. */
export const ManyTabs: Story = {
	render: () => (
		<div className="w-[640px] max-w-full">
			<AppShell
				brand="my-app"
				tabs={MANY.map((m, i) => ({ id: m.id, label: m.title, href: `#/${m.id}`, current: i === 11 ? ('true' as const) : undefined }))}
				tabsLabel="Modules"
				menu={MENU}
				moreLabel="More"
			>
				<Page />
			</AppShell>
		</div>
	),
};

// A fixed fake test: the story needs a dock, not a working A/B choice.
const DOCK_TEST: AbTest = {
	id: 'shell-story',
	label: 'Policy scorecard layout',
	summary: 'cards',
	value: 'cards',
	options: [
		{ id: 'cards', label: 'One card per policy', title: 'Cards.' },
		{ id: 'table', label: 'One compact table', title: 'Table.' },
	],
	onSelect: () => {},
};

const TALL_MENU: ShellMenu = {
	title: 'Queue',
	label: 'Queue pages',
	items: Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, label: `Page number ${i + 1}`, href: `#/queue/p${i}`, current: i === 0 ? ('page' as const) : undefined })),
};

/**
 * The bar and the side menu stay in place while the page scrolls. The menu holds 40 entries, more than a window:
 * it scrolls on its own instead of growing the page. The A/B dock sits in the content area, right of the menu.
 */
export const LongPageTallMenu: Story = {
	render: () => (
		<AppShell brand="my-app" tabs={tabs('queue')} tabsLabel="Modules" menu={TALL_MENU} actions={<span className="text-sm text-muted">actions</span>}>
			<div className="p-6 text-content">
				<h1 className="text-xl font-semibold">Long page</h1>
				{Array.from({ length: 60 }, (_, i) => (
					<p key={i} className="mt-4 text-muted">
						Paragraph {i + 1}. Scroll: the top bar and the side menu do not move.
					</p>
				))}
			</div>
			<AbDock enabled tests={[DOCK_TEST]} />
		</AppShell>
	),
};

function LongPage({ barOnScroll }: { barOnScroll: 'steady' | 'shrink' | 'hide' | 'icons' }) {
	return (
		<AppShell brand="my-app" tabs={tabs('queue')} tabsLabel="Modules" menu={TALL_MENU} barOnScroll={barOnScroll} actions={<span className="text-sm text-muted">actions</span>}>
			<div className="p-6 text-content">
				<h1 className="text-xl font-semibold">barOnScroll = {barOnScroll}</h1>
				{Array.from({ length: 60 }, (_, i) => (
					<p key={i} className="mt-4 text-muted">
						Paragraph {i + 1}. Scroll down, then up. Hover or Tab into the bar to expand it.
					</p>
				))}
			</div>
		</AppShell>
	);
}

/** After the first scroll the bar is 1.5rem with smaller text; full again at the top, on hover and on focus. */
export const BarShrink: Story = { render: () => <LongPage barOnScroll="shrink" /> };
/** The bar slides away when scrolling down and returns after scrolling up a little; the menu then sticks to the top. */
export const BarHide: Story = { render: () => <LongPage barOnScroll="hide" /> };
/** After the first scroll the bar is a 2rem strip of icons (tooltips carry the names). */
export const BarIcons: Story = { render: () => <LongPage barOnScroll="icons" /> };

const ICON = { size: 16, 'aria-hidden': true } as const;
const GROUPED_MENU: ShellMenu = {
	title: 'Queue',
	label: 'Queue pages',
	items: [
		{ id: 'overview', label: 'Overview', href: '#/queue', current: 'page', icon: <LayoutDashboard {...ICON} /> },
		{ id: 'jobs', label: 'Jobs', href: '#/queue/jobs', icon: <ListChecks {...ICON} /> },
		{ id: 'workers', label: 'Workers', href: '#/queue/workers', icon: <Cpu {...ICON} /> },
		{ kind: 'separator', id: 'admin', label: 'Administration' },
		...Array.from({ length: 30 }, (_, i) => ({ id: `a${i}`, label: `Admin page ${i + 1}`, href: `#/queue/a${i}`, icon: <Settings {...ICON} /> })),
		{ kind: 'separator', id: 'unlabelled' },
		{ id: 'about', label: 'About', href: '#/queue/about', icon: <Info {...ICON} /> },
	],
};

// A long entry: wider than the narrow menu, it is cut and its label carries a tooltip.
const LONG_ENTRY = 'Reconciliation of archived payment batches';
const WITH_LONG_ENTRY: ShellMenu = { ...GROUPED_MENU, items: [...GROUPED_MENU.items, { id: 'long', label: LONG_ENTRY, href: '#/queue/long', icon: <Info {...ICON} /> }] };
const SHORT_MENU: ShellMenu = { ...GROUPED_MENU, items: GROUPED_MENU.items.slice(0, 3) };

function MenuVariantDemo({ menuVariant, menu = GROUPED_MENU }: { menuVariant: ShellMenuVariant; menu?: ShellMenu }) {
	return (
		<AppShell brand="my-app" tabs={tabs('queue')} tabsLabel="Modules" menu={menu} menuVariant={menuVariant} resizeLabel="Resize the menu">
			<div className="p-6 text-content">
				<h1 className="text-xl font-semibold">menuVariant = {menuVariant}</h1>
				<p className="mt-2 text-muted">The menu holds more entries than the window: it scrolls on its own. Use the arrow keys, Home and End inside it.</p>
				{Array.from({ length: 40 }, (_, i) => (
					<p key={i} className="mt-4 text-muted">
						Paragraph {i + 1}.
					</p>
				))}
			</div>
		</AppShell>
	);
}

/** `menuHidden` is controlled by the host: here a plain button toggles it. The width of a resizable menu survives the round trip. */
export const MenuHiddenByTheHost: Story = {
	render: () => {
		const [hidden, setHidden] = useState(false);
		return (
			<AppShell brand="my-app" tabs={tabs('queue')} tabsLabel="Modules" menu={GROUPED_MENU} menuVariant="resizable" resizeLabel="Resize the menu" menuHidden={hidden}>
				<div className="p-6 text-content">
					<Button variant="secondary" size="sm" aria-expanded={!hidden} onClick={() => setHidden(h => !h)}>
						{hidden ? 'Show navigation' : 'Hide navigation'}
					</Button>
					<p className="mt-4 text-muted">Drag the menu edge, hide it, show it again: the width is kept.</p>
				</div>
			</AppShell>
		);
	},
};

/** The reference: 15rem fixed. */
export const MenuClassic: Story = { render: () => <MenuVariantDemo menuVariant="classic" /> };
/** 12rem fixed. */
export const MenuNarrow: Story = { render: () => <MenuVariantDemo menuVariant="narrow" menu={WITH_LONG_ENTRY} /> };
/** 19rem fixed. */
export const MenuWide: Story = { render: () => <MenuVariantDemo menuVariant="wide" /> };
/** clamp(12rem, 16vw, 22rem): resize the window. */
export const MenuFluid: Story = { render: () => <MenuVariantDemo menuVariant="fluid" /> };
/** As wide as the longest entry (here "Reconciliation of archived payment batches"), between 10rem and 24rem. */
export const MenuFit: Story = { render: () => <MenuVariantDemo menuVariant="fit" menu={WITH_LONG_ENTRY} /> };
/** As wide as the longest entry, here a short list: the 10rem minimum. */
export const MenuFitShort: Story = { render: () => <MenuVariantDemo menuVariant="fit" menu={SHORT_MENU} /> };
// The last entry has no icon: under 6rem it gets initials.
const RESIZABLE_MENU: ShellMenu = { ...WITH_LONG_ENTRY, items: [...WITH_LONG_ENTRY.items, { id: 'noicon', label: 'Entry without an icon', href: '#/queue/noicon' }] };
/**
 * Drag the right edge, or focus the handle and use Left/Right/Home/End; double-click resets. From 3.5rem (icons only
 * under 6rem) to 60% of the window, never leaving less than 20rem for the content; long labels are cut with an ellipsis.
 * Resize the window: the limits follow, the preference is kept in localStorage `app-shell.menu-width`.
 */
export const MenuResizable: Story = { render: () => <MenuVariantDemo menuVariant="resizable" menu={RESIZABLE_MENU} /> };

// A count on some entries: 0 is shown, a large value is shown whole, the current row has the surface pill, and a long label
// is cut while its pill stays. The "Odd value" entry holds a NaN: no pill, and one development warning in the console.
const BADGE_MENU: ShellMenu = {
	title: 'Queue',
	label: 'Queue pages',
	items: [
		{ id: 'overview', label: 'Overview', href: '#/queue', icon: <LayoutDashboard {...ICON} /> },
		{ id: 'jobs', label: 'Jobs', href: '#/queue/jobs', icon: <ListChecks {...ICON} />, current: 'page', badge: 3 },
		{ id: 'workers', label: 'Workers', href: '#/queue/workers', icon: <Cpu {...ICON} />, badge: 0 },
		{ id: 'failed', label: 'Failed runs', href: '#/queue/failed', icon: <Settings {...ICON} />, badge: 1234567 },
		{ id: 'long', label: LONG_ENTRY, href: '#/queue/long', icon: <Info {...ICON} />, badge: 42 },
		{ id: 'noicon', label: 'Entry without an icon', href: '#/queue/noicon', badge: 8 },
		{ id: 'odd', label: 'Odd value', href: '#/queue/odd', badge: Number.NaN },
	],
};
const BADGE_TABS: ShellItem[] = tabs('queue').map((tab, i) => ({ ...tab, badge: [5, 0, 120][i] }));

/** `ShellItem.badge` in the side menu and the top-bar tabs. Shrink the window or pick `narrow`: the label is cut, the pill stays. */
export const Badges: Story = {
	render: () => (
		<AppShell brand="my-app" tabs={BADGE_TABS} tabsLabel="Modules" menu={BADGE_MENU} menuVariant="narrow">
			<Page />
		</AppShell>
	),
};

// `resizable` reads its width from localStorage when it mounts: 4rem is under the 6rem where only icons are shown. The previous
// preference is put back when the story unmounts.
function IconsOnlyBadges() {
	const [previous] = useState(() => {
		const before = localStorage.getItem('app-shell.menu-width');
		localStorage.setItem('app-shell.menu-width', '4');
		return before;
	});
	useEffect(
		() => () => {
			if (previous === null) {
				localStorage.removeItem('app-shell.menu-width');
			} else {
				localStorage.setItem('app-shell.menu-width', previous);
			}
		},
		[previous],
	);
	return (
		<AppShell brand="my-app" tabs={BADGE_TABS} tabsLabel="Modules" menu={BADGE_MENU} menuVariant="resizable" resizeLabel="Resize the menu">
			<div className="p-6 text-content">
				<h1 className="text-xl font-semibold">Icons-only menu</h1>
				<p className="mt-2 text-muted">No pill under 6rem: hover a row for its tooltip, "Jobs (3)". Double-click the menu edge to widen it and get the pills back.</p>
			</div>
		</AppShell>
	);
}

/** The menu collapsed under 6rem (icons or initials only): the count is in the tooltip and the accessible name. */
export const BadgesIconsOnly: Story = { render: () => <IconsOnlyBadges /> };

// Every tone as a pill and every icon, in the side menu and in the top-bar tabs. `currentId` picks the entry that is
// current in both (the control in the panel): a neutral pill goes to the surface, a toned pill and an icon keep their tone.
const BADGE_GALLERY: { id: string; label: string; badge: ShellItem['badge'] }[] = [
	{ id: 'neutral', label: 'Neutral', badge: { count: 3, tone: 'neutral', label: '3 items' } },
	{ id: 'info', label: 'Info', badge: { count: 3, tone: 'info', label: '3 notes' } },
	{ id: 'success', label: 'Success', badge: { count: 3, tone: 'success', label: '3 passed' } },
	{ id: 'warning', label: 'Warning', badge: { count: 3, tone: 'warning', label: '3 warnings' } },
	{ id: 'danger', label: 'Danger', badge: { count: 3, tone: 'danger', label: '3 failures' } },
	{ id: 'i-info', label: 'Icon info', badge: { icon: 'info' } },
	{ id: 'i-success', label: 'Icon success', badge: { icon: 'success' } },
	{ id: 'i-warning', label: 'Icon warning', badge: { icon: 'warning', label: 'Needs attention' } },
	{ id: 'i-error', label: 'Icon error', badge: { icon: 'error', tone: 'danger' } },
	{ id: 'plain', label: 'Plain number', badge: 12 },
];

function BadgeGallery({ currentId }: { currentId: string }) {
	const asItem = (entry: (typeof BADGE_GALLERY)[number], section: 'page' | 'true'): ShellItem => ({
		id: entry.id,
		label: entry.label,
		href: `#/${entry.id}`,
		badge: entry.badge,
		current: entry.id === currentId ? section : undefined,
	});
	const menu: ShellMenu = { title: 'Badges', label: 'Badge pages', items: BADGE_GALLERY.map((entry) => asItem(entry, 'page')) };
	return (
		<AppShell brand="my-app" tabs={BADGE_GALLERY.map((entry) => asItem(entry, 'true'))} tabsLabel="Modules" menu={menu} menuVariant="wide">
			<div className="p-6 text-content">
				<h1 className="text-xl font-semibold">Badge tones and icons</h1>
				<p className="mt-2 text-muted">Hover a badge for its tooltip. Pick the current entry with the control; switch the theme in the toolbar to compare light and dark.</p>
			</div>
		</AppShell>
	);
}

/** `ShellItem.badge` as an object: five tones and four icons, side menu and tabs, current or not (control `currentId`). */
export const BadgeTonesAndIcons: StoryObj<{ currentId: string }> = {
	args: { currentId: 'danger' },
	argTypes: { currentId: { control: 'select', options: BADGE_GALLERY.map((entry) => entry.id) } },
	render: ({ currentId }) => <BadgeGallery currentId={currentId} />,
};

function MenuAbDemo() {
	// The host's way to compare the variants: one A/B test, the dock shows the one-line hint of each as a tooltip.
	const test = useAbTest({ id: 'shell-menu', label: 'Side menu', initial: 'classic', options: MENU_VARIANT_AB_OPTIONS });
	return (
		<AppShell brand="my-app" tabs={tabs('queue')} tabsLabel="Modules" menu={WITH_LONG_ENTRY} menuVariant={test.value} resizeLabel="Resize the menu">
			<div className="p-6 text-content">
				<h1 className="text-xl font-semibold">Side menu = {test.value}</h1>
				<p className="mt-2 text-muted">Pick a variant in the dock at the bottom; hover an option for its hint.</p>
			</div>
			<AbDock enabled tests={[test]} />
		</AppShell>
	);
}

/** All variants through the A/B dock (labels and hints come from `MENU_VARIANT_AB_OPTIONS`). */
export const MenuAbDock: Story = { render: () => <MenuAbDemo /> };

// ---- Browser check: does the left column ever show the PAGE background while the top bar animates? ----
// jsdom cannot see paint, so this is the real proof. The page background is a loud magenta. "Run the probe" scrolls the
// page down and back up (and by a few px only), and on EVERY animation frame looks, for several y from 0 down and three x
// inside the column, at the first element under the point that has a background: the shell root means the page
// background shows through. The report is written in the <pre data-testid="leak-report"> (read it with the browser tool).
const LEAK_PAGE_BG = '#ff00ff';

interface LeakRun {
	label: string;
	frames: number;
	leakFrames: number;
	/** First frames that leaked: time (ms), bar height variable, header height, menu top, y values where the page showed. */
	worst: Array<{ t: number; bar: string; headerH: number; menuTop: number; scrollY: number; leakYs: string }>;
	/** Every third frame, for the shape of the animation. */
	sample: Array<{ t: number; bar: string; headerH: number; menuTop: number; scrollY: number; leakPoints: number }>;
}

async function runLeakProbe(): Promise<LeakRun[]> {
	const aside = document.querySelector<HTMLElement>('[data-testid="shell-menu"]')!;
	const shell = aside.parentElement!.parentElement!;
	const header = shell.querySelector('header')!;
	const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));
	const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
	const clear = (c: string): boolean => c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
	const paintedBy = (x: number, y: number): Element | null => document.elementsFromPoint(x, y).find((el) => !clear(getComputedStyle(el).backgroundColor)) ?? null;
	const run = async (label: string, to: number): Promise<LeakRun> => {
		const t0 = performance.now();
		window.scrollTo(0, to);
		const all: Array<LeakRun['sample'][number] & { leakYs: string }> = [];
		let last = '';
		let still = 0;
		// Until the bar variable has not moved for 15 frames (20 frames at least, 90 at most).
		for (let i = 0; i < 90 && (i < 20 || still < 15); i++) {
			await frame();
			const bar = shell.style.getPropertyValue('--app-shell-bar-height');
			still = bar === last ? still + 1 : 0;
			last = bar;
			const width = aside.getBoundingClientRect().width;
			const ys: number[] = [];
			for (let y = 0; y < 120; y += 2) ys.push(y);
			for (let y = 120; y < innerHeight; y += 40) ys.push(y);
			ys.push(innerHeight - 1);
			const hits = new Set<number>();
			let points = 0;
			for (const x of [1, Math.floor(width / 2), Math.floor(width) - 4]) {
				for (const y of ys) {
					const el = paintedBy(x, y);
					if (el === null || el === shell || el === document.body || el === document.documentElement) {
						points += 1;
						hits.add(y);
					}
				}
			}
			all.push({ t: Math.round(performance.now() - t0), bar, headerH: +header.getBoundingClientRect().height.toFixed(2), menuTop: +aside.getBoundingClientRect().top.toFixed(2), scrollY: Math.round(scrollY), leakPoints: points, leakYs: [...hits].sort((a, b) => a - b).join(',') });
		}
		const leaks = all.filter((f) => f.leakPoints > 0);
		return { label, frames: all.length, leakFrames: leaks.length, worst: leaks.slice(0, 4).map(({ leakPoints: _p, ...rest }) => rest), sample: all.filter((_, i) => i % 3 === 0).map(({ leakYs: _y, ...rest }) => rest) };
	};
	window.scrollTo(0, 0);
	await sleep(500);
	// Hit testing skips pointer-events: none (the backdrop): make every element hit-testable so elementsFromPoint follows the paint order.
	const unblock = document.createElement('style');
	unblock.textContent = '* { pointer-events: auto !important; }';
	document.head.appendChild(unblock);
	const runs: LeakRun[] = [];
	runs.push(await run('shrink: scroll 0 -> 400', 400));
	await sleep(300);
	runs.push(await run('grow: scroll 400 -> 0', 0));
	await sleep(300);
	runs.push(await run('shrink: scroll 0 -> 12', 12));
	await sleep(300);
	runs.push(await run('grow: scroll 12 -> 0', 0));
	unblock.remove();
	return runs;
}

function LeakProbe({ theme, menuVariant, rem }: { theme: 'light' | 'dark'; menuVariant: ShellMenuVariant; rem?: number }) {
	// The stored preference is read when the shell mounts, which is after this render.
	useState(() => (rem === undefined ? localStorage.removeItem('app-shell.menu-width') : localStorage.setItem('app-shell.menu-width', String(rem))));
	const [report, setReport] = useState('');
	return (
		<ThemeScope theme={theme} surface="none" tokens={{ '--color-bg': LEAK_PAGE_BG }}>
			<AppShell brand="my-app" tabs={tabs('queue')} tabsLabel="Modules" menu={RESIZABLE_MENU} menuVariant={menuVariant} resizeLabel="Resize the menu" barOnScroll="shrink" actions={<span className="text-sm text-muted">actions</span>}>
				<div className="p-6 text-content">
					<h1 className="text-xl font-semibold">Leak probe ({theme}, {menuVariant}{rem === undefined ? '' : `, ${rem}rem`})</h1>
					<Button
						variant="secondary"
						size="sm"
						className="mt-2"
						onClick={() => {
							void runLeakProbe().then((runs) => setReport(JSON.stringify(runs.map((r) => ({ ...r, sample: r.sample.slice(0, 6) })), null, 1)));
						}}
					>
						Run the probe
					</Button>
					<pre data-testid="leak-report" className="mt-2 whitespace-pre-wrap text-xs">{report}</pre>
					{Array.from({ length: 80 }, (_, i) => (
						<p key={i} className="mt-4 text-muted">
							Paragraph {i + 1}.
						</p>
					))}
				</div>
			</AppShell>
		</ThemeScope>
	);
}

/** Magenta page background, barOnScroll shrink, resizable menu: the left column must stay the menu surface while the bar animates. Press "Run the probe". */
export const LeakProbeLight: Story = { render: () => <LeakProbe theme="light" menuVariant="resizable" /> };
/** Same, dark theme. */
export const LeakProbeDark: Story = { render: () => <LeakProbe theme="dark" menuVariant="resizable" /> };
/** Same with the menu at its 3.5rem minimum (icons only). */
export const LeakProbeRail: Story = { render: () => <LeakProbe theme="light" menuVariant="resizable" rem={3.5} /> };
