import React from 'react';
import {
	Archive,
	ArrowRight,
	CalendarClock,
	Check,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	Clock,
	Copy,
	Download,
	ExternalLink,
	Eye,
	FileText,
	Flame,
	Hand,
	Info,
	LayoutGrid,
	LayoutList,
	Link as LinkIcon,
	List,
	ListChecks,
	Lock,
	Pencil,
	Play,
	Plus,
	Power,
	RefreshCw,
	Rocket,
	RotateCcw,
	Search,
	Send,
	Trash2,
	TriangleAlert,
	Unlock,
	X,
} from 'lucide-react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';

// The icons a YAML view may name (`icon: external-link`). YAML cannot pass a React node, so this is the
// whole vocabulary: add an entry here when a view needs another icon.
// @formatter:off
export type IconComponent = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const ICONS = {
	'archive':       Archive,
	'arrow-right':   ArrowRight,
	'calendar-clock': CalendarClock,
	'check':         Check,
	'chevron-down':  ChevronDown,
	'chevron-right': ChevronRight,
	'chevron-up':    ChevronUp,
	'clock': Clock,
	'copy':          Copy,
	'download':      Download,
	'external-link': ExternalLink,
	'eye':           Eye,
	'file-text':     FileText,
	'flame': Flame,
	'hand': Hand,
	'info':          Info,
	'layout-grid': LayoutGrid,
	'layout-list': LayoutList,
	'link':          LinkIcon,
	'list':          List,
	'list-checks':   ListChecks,
	'lock':          Lock,
	'pencil':        Pencil,
	'play':          Play,
	'plus':          Plus,
	'power': Power,
	'refresh-cw':    RefreshCw,
	'rocket':        Rocket,
	'rotate-ccw':    RotateCcw,
	'search':        Search,
	'send':          Send,
	'trash':         Trash2,
	'triangle-alert': TriangleAlert,
	'unlock':        Unlock,
	'x':             X,
} satisfies Record<string, IconComponent>;
// @formatter:on

/** The names a YAML node may use for an icon. */
export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];
// Looked up by the text a node carries, which may be any string.
const ICON_LOOKUP: Readonly<Record<string, IconComponent | undefined>> = ICONS;

/**
 * The icon element for a YAML icon name. An unknown name is reported once with the supported names, and the
 * default `external-link` icon is shown instead of an empty, invisible control.
 */
export function iconByName(name: string | undefined, where: string, className = 'h-3.5 w-3.5'): React.ReactElement {
	const key = name ?? 'external-link';
	const Icon = ICON_LOOKUP[key];
	if (!Icon) {
		reportAuthoringMistake(`[${where}] unknown icon "${key}": showing "external-link". Supported icons: ${ICON_NAMES.join(', ')}.`, console.error);
	}
	const Resolved = Icon ?? ExternalLink;
	return <Resolved className={className} aria-hidden="true" />;
}

/**
 * The icon component for a YAML icon name, for components that lay the icon out themselves. Unlike `iconByName`
 * an unknown name shows no icon (a wrong icon in a page header is worse than none); it is reported once with the
 * supported names.
 */
export function iconComponentByName(name: string, where: string): IconComponent | undefined {
	const Icon = ICON_LOOKUP[name];
	if (!Icon) {
		reportAuthoringMistake(`[${where}] unknown icon "${name}": no icon is shown. Supported icons: ${ICON_NAMES.join(', ')}.`, console.error);
	}
	return Icon;
}

// React component types are functions, or objects tagged with $$typeof (memo, forwardRef, Lucide icons).
function isComponentType(value: unknown): value is IconComponent {
	return typeof value === 'function' || (typeof value === 'object' && value !== null && '$$typeof' in value);
}

/**
 * The icon component for an `icon` prop of a component (`component` names it in reports): a TSX caller passes a component, a YAML node an icon name.
 * Nothing (`undefined`, `null`, an empty string) is no icon. Anything else (a map from a source that has not loaded, a number) used to reach React as
 * an invalid element type and crash the page: it shows no icon and is reported once.
 */
export function resolveIconProp(icon: unknown, component: string): IconComponent | undefined {
	if (icon === undefined || icon === null || icon === '') {
		return undefined;
	}
	if (typeof icon === 'string') {
		return iconComponentByName(icon, `${component}.icon`);
	}
	if (isComponentType(icon)) {
		return icon;
	}
	reportAuthoringMistake(`[${component}] icon expects an icon name or an icon component but received ${Array.isArray(icon) ? 'a list' : typeof icon === 'object' ? 'a map' : typeof icon}: no icon is shown.`, console.error);
	return undefined;
}
