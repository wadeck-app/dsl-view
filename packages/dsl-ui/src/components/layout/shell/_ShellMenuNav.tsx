import React, { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { ShellItem, ShellLinkProps, ShellMenu } from './AppShell.js';
import { ItemBadge, labelWithBadge } from './ShellBadge.js';
import { initialsOf } from '@dsl-ui/components/display/images/initials.js';
import { isSeparator, menuFitKey, normalizeMenuEntries } from './shellMenuEntries.js';

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
const TRANSITION = 'transition-colors motion-reduce:transition-none';
// The "rail" look: neutral text on a grey fill and a 3px bar in --color-primary on the left edge. No rounded class on a row,
// current or not, so the bar is square.
const ROW_CURRENT = 'bg-surface-deeper font-medium text-content shadow-[inset_3px_0_0_0_var(--color-primary)]';
const ROW_OTHER = 'text-muted hover:bg-muted-bg hover:text-content';
const ITEM = `flex items-center gap-2 px-3 py-2 text-sm ${TRANSITION}`;
// Same size as a link (a smaller caption read as an afterthought); weight and the content colour (links are muted) tell it apart.
// `truncate`: a caption longer than the menu is cut with an ellipsis (its `title` has the whole text), never wrapped.
const CAPTION = 'truncate px-3 pb-1 pt-4 text-sm font-semibold text-content';
// Icons only (the menu is under 6rem wide): the icon or initials centered, no side padding to eat the room.
const ITEM_ICON_ONLY = `flex items-center justify-center px-0 py-2 text-sm ${TRANSITION}`;

function itemLink(item: ShellItem, renderLink: (props: ShellLinkProps) => React.ReactElement, iconsOnly: boolean): React.ReactElement {
	if (iconsOnly) {
		return renderLink({
			href: item.href,
			className: `${ITEM_ICON_ONLY} ${item.current ? ROW_CURRENT : ROW_OTHER} ${FOCUS}`,
			'aria-current': item.current,
			// The tooltip says what the icon is; the name stays in the DOM for assistive technology.
			title: labelWithBadge(item),
			children: (
				<>
					{item.icon !== undefined && item.icon !== null ? (
						item.icon
					) : (
						// Initials stand in for the icon, like the top bar's icon strip.
						<span aria-hidden="true" className="text-[0.625rem] font-semibold leading-none">
							{initialsOf(item.label)}
						</span>
					)}
					{/* No room for the pill: the count stays in the accessible name and in the tooltip. */}
					<span className="sr-only">
						{item.label}
						<ItemBadge item={item} variant="text" />
					</span>
				</>
			),
		});
	}
	return renderLink({
		href: item.href,
		className: `${ITEM} ${item.current ? ROW_CURRENT : ROW_OTHER} ${FOCUS}`,
		'aria-current': item.current,
		children: (
			<>
				{item.icon}
				{/* `data-menu-label`: what `fit` measures and what gets a `title` when it is cut. */}
				<span data-menu-label="" className="truncate">
					{item.label}
				</span>
				<ItemBadge item={item} current={item.current !== undefined} className="ml-auto" />
			</>
		),
	});
}

/**
 * A label wider than the room it has is cut by `truncate`: give it a `title` with the whole text, and take the title
 * away again when it fits. Measured after every change of width or entries, and when the window is resized (a `fluid`
 * menu changes width without any render).
 */
function useTruncationTitles(navRef: RefObject<HTMLElement | null>, width: string, key: string): void {
	useLayoutEffect(() => {
		const nav = navRef.current;
		if (!nav) {
			return;
		}
		const apply = (): void => {
			for (const label of Array.from(nav.querySelectorAll<HTMLElement>('[data-menu-label]'))) {
				// scrollWidth and clientWidth are rounded separately: a text that fits can read 1px wider than its box.
				if (label.scrollWidth > label.clientWidth + 1) {
					label.setAttribute('title', label.textContent ?? '');
				} else {
					label.removeAttribute('title');
				}
			}
		};
		apply();
		window.addEventListener('resize', apply);
		return () => window.removeEventListener('resize', apply);
	}, [navRef, width, key]);
}

/** The links and separators of the menu. Arrow keys, Home and End move between links; separators are never focusable. */
export function ShellMenuNav({
	menu,
	renderLink,
	width,
	iconsOnly = false,
}: {
	menu: ShellMenu;
	renderLink: (props: ShellLinkProps) => React.ReactElement;
	width: string;
	/** Icons (or initials) only, the label as tooltip; separators are a bare rule. */
	iconsOnly?: boolean;
}): React.ReactElement {
	const navRef = useRef<HTMLElement>(null);
	const entries = normalizeMenuEntries(menu.items);
	const currentId = entries.find((e) => !isSeparator(e) && e.current)?.id;
	// The current entry must not be hidden by the menu's own scroll.
	useEffect(() => {
		navRef.current?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' });
	}, [currentId]);
	useTruncationTitles(navRef, width, `${menuFitKey(menu)}${iconsOnly ? '' : ''}`);

	const onKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
		if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) {
			return;
		}
		const links = Array.from(navRef.current?.querySelectorAll<HTMLElement>('a[href]') ?? []);
		if (links.length === 0) {
			return;
		}
		const at = links.indexOf(document.activeElement as HTMLElement);
		let next = at;
		if (event.key === 'Home') {
			next = 0;
		} else if (event.key === 'End') {
			next = links.length - 1;
		} else if (event.key === 'ArrowDown') {
			next = Math.min(links.length - 1, at + 1);
		} else {
			next = Math.max(0, at - 1);
		}
		event.preventDefault();
		links[next]?.focus();
	};

	return (
		// The wrapper only listens to bubbling keys of the links inside it.
		// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
		<nav ref={navRef} aria-label={menu.label} className="flex flex-col gap-0.5" onKeyDown={onKeyDown}>
			{entries.map((entry) => {
				if (isSeparator(entry)) {
					if (entry.label === undefined) {
						return <div key={entry.id} role="separator" className="my-1 h-px shrink-0 bg-border" />;
					}
					if (iconsOnly) {
						// No room for the caption: a rule that keeps its name for assistive technology.
						return <div key={entry.id} role="separator" aria-label={entry.label} className="my-1 h-px shrink-0 bg-border" />;
					}
					return (
						<div key={entry.id} role="separator" aria-label={entry.label}>
							{/* `data-menu-label`: gets a `title` with the whole text when it is cut. */}
							<div aria-hidden="true" data-menu-label="" className={CAPTION}>
								{entry.label}
							</div>
						</div>
					);
				}
				return <React.Fragment key={entry.id}>{itemLink(entry, renderLink, iconsOnly)}</React.Fragment>;
			})}
		</nav>
	);
}
