import type { ShellItem, ShellMenu, ShellMenuEntry, ShellSeparator } from './AppShell.js';
import { shellBadgeFitKey } from './ShellBadge.js';

export const isSeparator = (entry: ShellMenuEntry): entry is ShellSeparator => entry.kind === 'separator';

/**
 * The entries to draw. Separators come from data written by modules, so a leading, trailing or doubled one is dropped
 * silently (there is nothing the author could usefully fix). Of two consecutive separators the labelled one stays.
 */
export function normalizeMenuEntries(entries: readonly ShellMenuEntry[]): ShellMenuEntry[] {
	const out: ShellMenuEntry[] = [];
	for (const entry of entries) {
		if (!isSeparator(entry)) {
			out.push(entry);
			continue;
		}
		const last = out[out.length - 1];
		if (last === undefined) {
			continue;
		}
		if (isSeparator(last)) {
			if (last.label === undefined && entry.label !== undefined) {
				out[out.length - 1] = entry;
			}
			continue;
		}
		out.push(entry);
	}
	const end = out[out.length - 1];
	if (end !== undefined && isSeparator(end)) {
		out.pop();
	}
	return out;
}

/** What a measured width depends on: the labels of the links, whether each has an icon and its badge (not the separators). */
export function menuFitKey(menu: ShellMenu): string {
	return normalizeMenuEntries(menu.items)
		.filter((entry): entry is ShellItem => !isSeparator(entry))
		.map((entry) => `${entry.label}\u0000${entry.icon === undefined || entry.icon === null ? 0 : 1}\u0000${shellBadgeFitKey(entry.badge)}`)
		.join('\u0001');
}
