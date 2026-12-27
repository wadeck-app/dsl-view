import React, { useEffect, type RefObject } from 'react';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import type { ShellLinkProps, ShellMenu } from './AppShell.js';
import { MENU_FIXED_WIDTH, MENU_VARIANT_AB_OPTIONS, type ShellMenuVariant } from './shellMenuVariants.js';
import type { ResizableMenuWidth } from './useMenuWidth.js';
import { ResizeHandle } from './_ShellResizeHandle.js';
import { ShellMenuNav } from './_ShellMenuNav.js';

export { ShellMenuNav };
export { normalizeMenuEntries, menuFitKey } from './shellMenuEntries.js';

/** The values `menuVariant` accepts, as a lookup (for the unknown-value warning). */
export const MENU_VARIANTS = Object.fromEntries(Object.keys(MENU_VARIANT_AB_OPTIONS).map((variant) => [variant, variant])) as Readonly<Record<ShellMenuVariant, ShellMenuVariant>>;

/** True for the variants whose width is a constant (`MENU_FIXED_WIDTH`). */
export const isFixedWidthVariant = (variant: ShellMenuVariant): variant is keyof typeof MENU_FIXED_WIDTH => Object.prototype.hasOwnProperty.call(MENU_FIXED_WIDTH, variant);

// sticky under the bar; self-start: a stretched flex item is as tall as the page and has nothing to stick against.
// dvh where supported (mobile toolbars), vh otherwise.
// No transition on top, height or width: top and height read --app-shell-bar-height, which AppShell already moves frame
// by frame, and the width follows --app-shell-menu-width, which follows the pointer while the menu is dragged. A
// transition on top of either would chase the value with a lag and open a gap.
const FRAME = 'sticky flex h-[calc(100vh-var(--app-shell-bar-height))] shrink-0 self-start flex-col supports-[height:100dvh]:h-[calc(100dvh-var(--app-shell-bar-height))] border-r border-border bg-surface';

/**
 * The permanent side column. It is sticky under the top bar and scrolls on its own (`data-menu-scroller` marks the
 * element that scrolls). Its width is the CSS variable `--app-shell-menu-width`, which AppShell computes per variant.
 * `resize` is given for the `resizable` variant only, and adds the drag handle on the right edge, outside the scroll box.
 */
export function ShellSideMenu({
	menu,
	renderLink,
	width,
	asideRef,
	resize,
	resizeLabel,
	iconsOnly = false,
}: {
	menu: ShellMenu;
	renderLink: (props: ShellLinkProps) => React.ReactElement;
	/** The width published in the variable: only used here to know when to look at the labels again. */
	width: string;
	asideRef: RefObject<HTMLElement | null>;
	resize?: ResizableMenuWidth;
	resizeLabel?: string;
	/** Show icons (or initials) only: the `resizable` menu under 6rem. */
	iconsOnly?: boolean;
}): React.ReactElement {
	const missingLabel = resize !== undefined && (resizeLabel === undefined || resizeLabel === '');
	useEffect(() => {
		if (missingLabel) {
			reportAuthoringMistake(
				`[AppShell] menuVariant "resizable" has a drag handle that needs a name for assistive technology: pass \`resizeLabel\` (for example "Resize the menu", in the language of the page). It is named "${menu.label}" meanwhile.`,
			);
		}
	}, [missingLabel, menu.label]);

	return (
		<aside ref={asideRef} data-testid="shell-menu" data-surface-level="0" style={{ top: 'var(--app-shell-bar-height)', width: 'var(--app-shell-menu-width)' }} className={FRAME}>
			{/* overflow-x-hidden: scrolls vertically only. A label is cut by `truncate`, so nothing may ask for a horizontal scrollbar. */}
			<div data-menu-scroller="" className={`flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden ${iconsOnly ? 'p-1.5' : 'p-3'}`}>
				<h2 className="sr-only">{menu.title}</h2>
				<ShellMenuNav menu={menu} renderLink={renderLink} width={width} iconsOnly={iconsOnly} />
			</div>
			{resize !== undefined && <ResizeHandle resize={resize} label={missingLabel || resizeLabel === undefined ? menu.label : resizeLabel} />}
		</aside>
	);
}
