import React from 'react';
import {
	Archive,
	ArrowDown,
	ArrowLeft,
	ArrowRight,
	ArrowUp,
	ArrowUpDown,
	Ban,
	Bot,
	CalendarClock,
	ChartGantt,
	Check,
	CheckCheck,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	Circle,
	CircleAlert,
	CircleCheck,
	CircleDot,
	CircleHelp,
	CircleOff,
	CircleX,
	Clock,
	Copy,
	Download,
	EllipsisVertical,
	ExternalLink,
	Eye,
	FileText,
	Flag,
	Flame,
	Folder,
	FolderCog,
	FolderInput,
	FolderOpen,
	FolderPlus,
	GitBranch,
	GitFork,
	Globe,
	Hand,
	History as HistoryIcon,
	ImageOff,
	Info,
	Keyboard,
	KeyRound,
	LayoutGrid,
	LayoutList,
	Link as LinkIcon,
	List,
	ListChecks,
	LoaderCircle,
	Lock,
	Maximize,
	MessageSquarePlus,
	MessageSquareShare,
	Minimize,
	OctagonAlert,
	Paperclip,
	Pause,
	Pencil,
	Pin,
	PinOff,
	Play,
	Plug,
	Plus,
	Power,
	RefreshCw,
	Rocket,
	RotateCcw,
	RotateCw,
	ScrollText,
	Search,
	Send,
	SendHorizontal,
	ServerCog,
	ShieldAlert,
	ShieldCheck,
	ShieldMinus,
	ShieldPlus,
	Square,
	SquareTerminal,
	Trash2,
	TriangleAlert,
	Unlock,
	UserCog,
	Wand,
	X,
	Zap,
	FlagOff,
	Layers,
	Settings2,
	User,
	Wrench,
} from 'lucide-react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

// The icons a YAML view may name (`icon: external-link`). YAML cannot pass a React node, so this is the
// whole vocabulary: add an entry here when a view needs another icon.
// @formatter:off
export type IconComponent = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const ICONS = {
	'archive': Archive,
	'arrow-down': ArrowDown,
	'arrow-left': ArrowLeft,
	'arrow-right': ArrowRight,
	'arrow-up': ArrowUp,
	'arrow-up-down': ArrowUpDown,
	'ban': Ban,
	'bot': Bot,
	'calendar-clock': CalendarClock,
	'chart-gantt': ChartGantt,
	'check': Check,
	'check-check': CheckCheck,
	'chevron-down': ChevronDown,
	'chevron-right': ChevronRight,
	'chevron-up': ChevronUp,
	circle: Circle,
	'circle-alert': CircleAlert,
	'circle-check': CircleCheck,
	'circle-dot': CircleDot,
	'circle-help': CircleHelp,
	'circle-off': CircleOff,
	'circle-x': CircleX,
	'clock': Clock,
	'copy': Copy,
	'download': Download,
	'ellipsis-vertical': EllipsisVertical,
	'external-link': ExternalLink,
	'eye': Eye,
	'file-text': FileText,
	'flag': Flag,
	'flame': Flame,
	'folder': Folder,
	'folder-cog': FolderCog,
	'folder-input': FolderInput,
	'folder-open': FolderOpen,
	'folder-plus': FolderPlus,
	'git-branch': GitBranch,
	'git-fork': GitFork,
	'globe': Globe,
	'hand': Hand,
	'history': HistoryIcon,
	'image-off': ImageOff,
	'info': Info,
	'key-round': KeyRound,
	'keyboard': Keyboard,
	'layout-grid': LayoutGrid,
	'layout-list': LayoutList,
	'link': LinkIcon,
	'list': List,
	'list-checks': ListChecks,
	'loader-circle': LoaderCircle,
	'lock': Lock,
	'maximize': Maximize,
	'message-square-plus': MessageSquarePlus,
	'message-square-share': MessageSquareShare,
	'minimize': Minimize,
	'octagon-alert': OctagonAlert,
	'paperclip': Paperclip,
	'pause': Pause,
	'pencil': Pencil,
	'pin': Pin,
	'pin-off': PinOff,
	'play': Play,
	'plug': Plug,
	'plus': Plus,
	'power': Power,
	'refresh-cw': RefreshCw,
	'rocket': Rocket,
	'rotate-ccw': RotateCcw,
	'rotate-cw': RotateCw,
	'scroll-text': ScrollText,
	'search': Search,
	'send': Send,
	'send-horizontal': SendHorizontal,
	'server-cog': ServerCog,
	'shield-alert': ShieldAlert,
	'shield-check': ShieldCheck,
	'shield-minus': ShieldMinus,
	'shield-plus': ShieldPlus,
	'square': Square,
	'square-terminal': SquareTerminal,
	'trash': Trash2,
	'triangle-alert': TriangleAlert,
	'unlock': Unlock,
	'user-cog': UserCog,
	'wand': Wand,
	'x': X,
	'zap': Zap,
	'flag-off': FlagOff,
	'layers': Layers,
	'settings-2': Settings2,
	'user': User,
	'wrench': Wrench,
} satisfies Record<string, IconComponent>;
// @formatter:on

/** The names a YAML node may use for an icon. */
export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];
/** Letters and digits only, lowercase: "ArrowDown", "arrow_down" and "arrow-down" are one word. */
const squash = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, '');

function editDistance(a: string, b: string): number {
	let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
	for (let i = 1; i <= a.length; i++) {
		const current = [i];
		for (let j = 1; j <= b.length; j++) {
			current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
		previous = current;
	}
	return previous[b.length];
}

/**
 * Up to three icon names that look like `name`: the same word written another way ("Plus", "ArrowDown"), a name that contains it or is contained
 * in it ("wand2" for "wand", "trash-2" for "trash"), or one or two typos away. Nothing when none resembles it.
 */
export function closestIconNames(name: string): IconName[] {
	const wanted = squash(name);
	if (wanted === '') {
		return [];
	}
	const exact = ICON_NAMES.filter(candidate => squash(candidate) === wanted);
	if (exact.length > 0) {
		return exact.slice(0, 3);
	}
	return ICON_NAMES.map(candidate => {
		const flat = squash(candidate);
		const related = (flat.length >= 4 && wanted.includes(flat)) || (wanted.length >= 3 && flat.includes(wanted));
		return { candidate, score: related ? 0 : editDistance(wanted, flat) };
	})
		.filter(({ score, candidate }) => score <= (squash(candidate).length >= 5 ? 2 : 1) && score <= Math.floor(wanted.length / 2))
		.sort((a, b) => a.score - b.score)
		.slice(0, 3)
		.map(({ candidate }) => candidate);
}

/** The tail of an unknown-icon report: the closest names, and that names are lowercase when the one given is not. */
export function unknownIconAdvice(name: string): string {
	const closest = closestIconNames(name);
	const parts = [];
	if (closest.length > 0) {
		parts.push(`Did you mean: ${closest.join(', ')}?`);
	}
	if (name !== name.toLowerCase()) {
		parts.push('Icon names are lowercase with dashes.');
	}
	return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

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
		reportAuthoringMistake(`[${where}] unknown icon "${key}": showing "external-link".${unknownIconAdvice(key)} Supported icons: ${ICON_NAMES.join(', ')}.`, console.error);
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
		reportAuthoringMistake(`[${where}] unknown icon "${name}": no icon is shown.${unknownIconAdvice(name)} Supported icons: ${ICON_NAMES.join(', ')}.`, console.error);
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
