// src/schemas/generated-node-schemas.ts - GENERATED from XxxProps interfaces by scripts/generate-node-schemas.ts, do not edit
import { z } from 'zod';

// Directives every DSL node may carry (mirrors KNOWN_DSL_KEYS in dsl-renderer, a test keeps them in sync).
// A node is authored with `$type`, never `type`: `type` is an ordinary prop of some components (Chart, ButtonAction).
// Other keys are not rejected here: unknown keys are reported by the knownKeys check, not twice.
const baseNode = z.object({
	$type: z.string(),
	$if: z.unknown().optional(),
	$context: z.unknown().optional(),
	$route: z.unknown().optional(),
	$extends: z.unknown().optional(),
	$id: z.unknown().optional(),
});

// A prop may hold an expression (`$sources.x`, `!$vars.y`, `$a != $b`) resolved at render time, so it is accepted wherever the literal is.
const expr = z.string().regex(/^\s*(?:\$|!+\s*[$(])/);
const dsl = <T extends z.ZodType>(schema: T) => z.union([schema, expr]);

export const ActionButtonNodeSchema = baseNode.extend({
	action: z.string(),
	label: z.string(),
	params: dsl(z.record(z.string(), z.unknown())).optional(),
	body: dsl(z.record(z.string(), z.unknown())).optional(),
	icon: z.string().optional(),
	iconOnly: dsl(z.boolean()).optional(),
	variant: dsl(z.enum(['primary', 'secondary', 'danger', 'danger-outline', 'success', 'neutral', 'ghost', 'link'])).optional(),
	underline: dsl(z.enum(['hover', 'always'])).optional(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).optional(),
	sizeOverrideReason: z.string().optional(),
	ariaLabel: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	actionPending: dsl(z.record(z.string(), z.boolean())).optional(),
	loadingStyle: dsl(z.enum(['orbit', 'none'])).default('orbit'),
});

export const ButtonActionNodeSchema = baseNode.extend({
	label: z.string(),
	variant: dsl(z.enum(['primary', 'secondary', 'neutral', 'danger', 'danger-outline', 'success', 'ghost', 'link'])).optional(),
	icon: dsl(z.array(z.unknown())).optional(),
	iconOnly: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).optional(),
	sizeOverrideReason: z.string().optional(),
	ariaLabel: z.string().optional(),
	tooltip: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	loading: dsl(z.boolean()).optional(),
	type: dsl(z.enum(['button', 'submit'])).optional(),
	form: z.string().optional(),
	ariaExpanded: dsl(z.boolean()).optional(),
	current: dsl(z.union([z.boolean(), z.literal('page')])).optional(),
	ariaControls: z.string().optional(),
	underline: dsl(z.enum(['hover', 'always'])).optional(),
	autoFocus: dsl(z.boolean()).optional(),
	'aria-describedby': z.string().optional(),
	elementRef: z.unknown().optional(),
	popup: dsl(z.enum(['menu', 'dialog', 'listbox', 'tree', 'grid'])).optional(),
	trailingIcon: dsl(z.enum(['chevron-down', 'chevron-up', 'arrow-up', 'arrow-down', 'arrow-up-down'])).optional(),
	count: dsl(z.number()).optional(),
	fullWidth: dsl(z.boolean()).optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
});

export const ChipButtonNodeSchema = baseNode.extend({
	active: dsl(z.boolean()).optional(),
	color: z.unknown().optional(),
	tone: dsl(z.enum(['neutral', 'info', 'success', 'warning', 'danger', 'primary'])).optional(),
	look: dsl(z.enum(['chip', 'row'])).optional(),
	fullWidth: dsl(z.boolean()).optional(),
	items: dsl(z.array(z.unknown())).optional(),
	shape: dsl(z.enum(['pill', 'square'])).optional(),
	emphasis: dsl(z.enum(['subtle', 'strong'])).optional(),
	icon: dsl(z.array(z.unknown())).optional(),
	'aria-pressed': dsl(z.boolean()).optional(),
	'aria-label': z.string().optional(),
	title: z.string().optional(),
	className: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	elementRef: z.unknown().optional(),
	popup: dsl(z.enum(['menu', 'dialog', 'listbox', 'tree', 'grid'])).optional(),
	ariaExpanded: dsl(z.boolean()).optional(),
	ariaControls: z.string().optional(),
	trailingIcon: dsl(z.enum(['chevron-down', 'chevron-up', 'arrow-up', 'arrow-down', 'arrow-up-down'])).optional(),
	count: dsl(z.number()).optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
});

export const CopyButtonNodeSchema = baseNode.extend({
	text: z.string(),
	label: z.string().default('Copy'),
	copiedLabel: z.string().default('Copied'),
	resetAfterMs: dsl(z.number()).default(2000),
	failureLabel: z.string().default('Copy failed'),
	iconOnly: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).default('sm'),
});

export const IconButtonNodeSchema = baseNode.extend({
	icon: dsl(z.array(z.unknown())).optional(),
	'aria-label': z.string(),
	size: dsl(z.enum(['icon', 'icon-field', 'icon-sm', 'icon-xs'])).optional(),
	tooltip: dsl(z.union([z.string(), z.literal(false)])).optional(),
	badge: dsl(z.union([z.number(), z.string()])).optional(),
	count: dsl(z.number()).optional(),
	pressed: dsl(z.boolean()).optional(),
});

export const RefreshButtonNodeSchema = baseNode.extend({
	loading: dsl(z.boolean()).optional(),
	source: z.string().optional(),
	label: z.string().default('Refresh'),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
});

export const TextButtonNodeSchema = baseNode.extend({
	label: z.string().optional(),
	items: dsl(z.array(z.unknown())).optional(),
	ariaLabel: z.string().optional(),
	fullWidth: dsl(z.boolean()).optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	hoverIcon: z.string().optional(),
	ariaExpanded: dsl(z.boolean()).optional(),
	ariaControls: z.string().optional(),
	popup: dsl(z.enum(['menu', 'dialog', 'listbox', 'tree', 'grid'])).optional(),
	elementRef: z.unknown().optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
});

export const ToggleButtonNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	'aria-describedby': z.string().optional(),
});

const ColorOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	color: z.string().optional(),
	none: z.boolean().optional(),
});

export const ColorPickerNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	options: dsl(z.array(ColorOptionSchema)),
	radio: dsl(z.boolean()).default(false),
	labels: dsl(z.boolean()).default(false),
	hideLabel: dsl(z.boolean()).default(false),
});

export const SliderNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	min: dsl(z.number()).optional(),
	max: dsl(z.number()).optional(),
	step: dsl(z.number()).optional(),
	disabled: dsl(z.boolean()).optional(),
	label: z.string().optional(),
	showValue: dsl(z.boolean()).optional(),
});

export const ListRowNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	selected: dsl(z.boolean()).optional(),
	current: dsl(z.boolean()).optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	'aria-describedby': z.string().optional(),
	to: z.string().optional(),
	href: z.string().optional(),
	autoFocus: dsl(z.boolean()).optional(),
	ariaLabel: z.string().optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
});

const CompactMultiSelectOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	count: z.number().optional(),
});

export const CompactMultiSelectNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	urlParam: z.string().optional(),
	resetUrlParams: dsl(z.array(z.string())).optional(),
	options: dsl(z.array(CompactMultiSelectOptionSchema)),
	ariaLabel: z.string(),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['md', 'sm'])).optional(),
	searchable: dsl(z.boolean()).optional(),
	searchLabel: z.string().optional(),
	selectAll: dsl(z.boolean()).optional(),
	selectAllLabel: z.string().optional(),
	open: dsl(z.boolean()).optional(),
	label: z.string().optional(),
	showSelectedCount: dsl(z.boolean()).optional(),
});

export const CompactSelectNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	urlParam: z.string().optional(),
	resetUrlParams: dsl(z.array(z.string())).optional(),
	options: dsl(z.array(z.unknown())),
	ariaLabel: z.string(),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	busy: dsl(z.boolean()).default(false),
	size: dsl(z.enum(['md', 'sm'])).optional(),
	tooltip: z.string().optional(),
	defaultValue: z.string().optional(),
	storageKey: z.string().optional(),
});

export const PageSizeSelectNodeSchema = baseNode.extend({
	urlParam: z.string().optional(),
	resetUrlParams: dsl(z.array(z.string())).optional(),
	value: dsl(z.number()).optional(),
	options: dsl(z.array(z.number())),
	default: dsl(z.number()).optional(),
});

const SegmentedControlOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	icon: z.string().optional(),
	iconOnly: z.boolean().optional(),
	tooltip: z.string().optional(),
});

export const SegmentedControlNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	options: dsl(z.array(SegmentedControlOptionSchema)),
	ariaLabel: z.string(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).optional(),
	disabled: dsl(z.boolean()).optional(),
});

const ThemeOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	icon: z.string(),
});

export const ThemePickerNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	options: dsl(z.array(ThemeOptionSchema)),
});

const CheckboxChangeEventSchema = z.object({
	target: z.object({
		checked: z.boolean(),
		name: z.string().optional(),
		value: z.string().optional(),
	}),
	currentTarget: z.unknown(),
	nativeEvent: z.unknown(),
});

export const CheckboxNodeSchema = baseNode.extend({
	label: z.string().optional(),
	checked: dsl(z.boolean()).optional(),
	defaultChecked: dsl(z.boolean()).optional(),
	indeterminate: dsl(z.boolean()).default(false),
	isolate: dsl(z.boolean()).default(false),
	ref: z.unknown().optional(),
});

const CheckboxOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	disabled: z.boolean().optional(),
});

export const CheckboxGroupNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	options: dsl(z.array(CheckboxOptionSchema)),
	label: z.string().optional(),
	orientation: dsl(z.enum(['vertical', 'horizontal'])).optional(),
});

export const LiveToggleNodeSchema = baseNode.extend({
	live: dsl(z.boolean()).optional(),
	urlParam: z.string().optional(),
});

export const RadioNodeSchema = baseNode.extend({
	ref: z.unknown().optional(),
});

const RadioOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	description: z.string().optional(),
	disabled: z.boolean().optional(),
	icon: z.string().optional(),
	tooltip: z.string().optional(),
});

export const RadioGroupNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	options: dsl(z.array(RadioOptionSchema)),
	label: z.string().optional(),
	hideLabel: dsl(z.boolean()).optional(),
	orientation: dsl(z.enum(['vertical', 'horizontal'])).optional(),
});

export const SwitchNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['sm', 'md'])).optional(),
	'aria-describedby': z.string().optional(),
});

const AbVariantSpecSchema = z.object({
	label: z.string(),
	hint: z.string(),
	view: z.unknown(),
});

export const AbTestNodeSchema = baseNode.extend({
	id: z.string(),
	label: z.string(),
	initial: z.string(),
	variants: dsl(z.record(z.string(), AbVariantSpecSchema)),
});

const ChartSeriesConfigSchema = z.object({
	key: z.string(),
	name: z.string(),
	color: z.string().optional(),
	type: z.enum(['line', 'bar', 'area']).default('line'),
	yAxisId: z.enum(['left', 'right']).default('left'),
	href: z.string().optional(),
	hrefKey: z.string().optional(),
	labelKey: z.string().optional(),
	baseline: z.boolean().default(false),
});

export const ChartNodeSchema = baseNode.extend({
	data: dsl(z.array(z.unknown())).optional(),
	error: z.string().optional(),
	emptyMessage: z.string().default('No data'),
	xAxisKey: z.string(),
	xAxisType: dsl(z.enum(['time', 'category'])),
	xFormat: z.unknown().default('date'),
	yFormat: z.unknown().default('bytes'),
	yUnit: z.string().optional(),
	variant: dsl(z.enum(['default', 'sparkline'])).default('default'),
	showLegend: dsl(z.boolean()).optional(),
	height: dsl(z.number()).default(300),
	fill: dsl(z.boolean()).default(false),
	ariaLabel: z.string().optional(),
	xLabelKey: z.string().optional(),
	tooltipTitleKey: z.string().optional(),
	tooltipNoteKey: z.string().optional(),
	showYAxis: dsl(z.boolean()).default(true),
	xTickInterval: dsl(z.enum(['auto', 'all'])).default('auto'),
	yAllowDecimals: dsl(z.boolean()).default(true),
	series: dsl(z.array(ChartSeriesConfigSchema)),
});

export const SparklineViewNodeSchema = baseNode.extend({
	points: dsl(z.array(z.unknown())),
	ariaLabel: z.string(),
	className: z.string().optional(),
});

export const AlertCardNodeSchema = baseNode.extend({
	tone: dsl(z.enum(['info', 'success', 'warning', 'danger'])).optional(),
	title: z.string(),
	meta: z.string().optional(),
	closeLabel: z.string().optional(),
	severityLabel: z.string().optional(),
	progress: dsl(z.number()).optional(),
	progressLabel: z.string().optional(),
	items: dsl(z.array(z.unknown())).optional(),
});

export const BannerNodeSchema = baseNode.extend({
	variant: dsl(z.enum(['danger', 'warning', 'info'])).optional(),
	ariaLabel: z.string().optional(),
	announce: z.unknown().optional(),
	items: dsl(z.array(z.unknown())).optional(),
	action: dsl(z.array(z.unknown())).optional(),
	details: dsl(z.array(z.unknown())).optional(),
	detailsLabel: z.string().default('Show details'),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
	overlay: dsl(z.boolean()).default(false),
});

export const FetchSpinnerNodeSchema = baseNode.extend({
	loading: dsl(z.boolean()),
});

export const NoticeNodeSchema = baseNode.extend({
	label: z.string(),
	variant: z.unknown().optional(),
	showMoreLabel: z.string().optional(),
	showLessLabel: z.string().optional(),
	maxLines: dsl(z.number()).optional(),
});

const NoticeRowActionSchema = z.object({
	label: z.string(),
});

export const NoticeRowNodeSchema = baseNode.extend({
	variant: z.unknown().optional(),
	summary: z.string(),
	details: z.string(),
	command: z.string().optional(),
	copyLabel: z.string().optional(),
	copiedLabel: z.string().optional(),
	failureLabel: z.string().optional(),
	action: dsl(NoticeRowActionSchema).optional(),
	dismissLabel: z.string().optional(),
});

const ProgressSegmentSchema = z.object({
	value: z.number(),
	variant: z.enum(['default', 'success', 'danger', 'warning', 'muted']).optional(),
	hue: z.number().optional(),
	label: z.string().optional(),
});

export const ProgressNodeSchema = baseNode.extend({
	value: dsl(z.number()).optional(),
	max: dsl(z.number()).optional(),
	from: dsl(z.number()).optional(),
	variant: dsl(z.enum(['default', 'success', 'danger', 'warning', 'muted'])).optional(),
	hue: dsl(z.number()).optional(),
	segments: dsl(z.array(ProgressSegmentSchema)).optional(),
	label: z.string().optional(),
	showValue: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['sm', 'md'])).optional(),
	layout: dsl(z.enum(['stacked', 'inline'])).optional(),
	valueLabel: z.string().optional(),
});

export const SkeletonNodeSchema = baseNode.extend({
	width: z.string().optional(),
	height: z.string().optional(),
	variant: dsl(z.enum(['line', 'circle', 'block'])).optional(),
	count: dsl(z.number()).optional(),
	decorative: dsl(z.boolean()).optional(),
});

export const SpinnerNodeSchema = baseNode.extend({
	size: dsl(z.enum(['sm', 'md', 'lg'])).optional(),
	label: z.string().optional(),
});

export const PageHeaderNodeSchema = baseNode.extend({
	title: z.string(),
	subtitle: z.string().optional(),
	icon: dsl(z.union([z.unknown(), z.unknown()])).optional(),
	headerActions: dsl(z.array(z.unknown())).optional(),
	size: dsl(z.enum(['default', 'sm'])).optional(),
	level: dsl(z.union([z.literal(1), z.literal(2)])).default(2),
	placement: dsl(z.enum(['page', 'trail'])).optional(),
});

export const IconNodeSchema = baseNode.extend({
	name: z.string(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).optional(),
	label: z.string().optional(),
	invisible: dsl(z.boolean()).optional(),
	tone: z.unknown().optional(),
	spin: dsl(z.boolean()).optional(),
});

export const AvatarNodeSchema = baseNode.extend({
	src: z.string().optional(),
	alt: z.string().optional(),
	fallback: z.string().optional(),
	size: dsl(z.enum(['sm', 'md', 'lg'])).optional(),
});

export const ImageNodeSchema = baseNode.extend({
	src: z.string(),
	alt: z.string(),
	height: dsl(z.number()).optional(),
	fit: dsl(z.enum(['cover', 'contain'])).default('contain'),
	enlargeable: dsl(z.boolean()).default(false),
});

const ImageGalleryItemSchema = z.object({
	src: z.string(),
	alt: z.string(),
	name: z.string().optional(),
});

export const ImageGalleryNodeSchema = baseNode.extend({
	label: z.string(),
	items: dsl(z.array(ImageGalleryItemSchema)),
	thumbnailHeight: dsl(z.number()).default(96),
	urlParam: z.string().optional(),
});

export const BadgeNodeSchema = baseNode.extend({
	label: dsl(z.union([z.string(), z.number()])),
	variant: dsl(z.enum(['default', 'primary', 'success', 'warning', 'danger', 'info'])).optional(),
	hue: dsl(z.union([z.unknown(), z.number()])).optional(),
	dashed: dsl(z.boolean()).optional(),
	loading: dsl(z.boolean()).optional(),
	loadingStyle: dsl(z.enum(['orbit', 'spinner'])).optional(),
	icon: z.string().optional(),
	ariaLabel: z.string().optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
	tone: dsl(z.enum(['solid', 'subtle'])).optional(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).optional(),
	href: z.string().optional(),
	external: dsl(z.boolean()).optional(),
	removeLabel: z.string().optional(),
	title: z.string().optional(),
	focusable: dsl(z.boolean()).optional(),
});

const FigureTrendSchema = z.object({
	direction: z.enum(['up', 'down', 'flat', 'none']),
	text: z.string(),
	spark: z.array(z.number().nullable()).optional(),
	points: z.array(z.unknown()).optional(),
});

const FigureSchema = z.object({
	label: z.string(),
	value: z.union([z.string(), z.number()]),
	unit: z.string().optional(),
	href: z.string().optional(),
	external: z.boolean().optional(),
	trend: FigureTrendSchema.optional(),
	pointsLabel: z.string().optional(),
});

export const FigureRowNodeSchema = baseNode.extend({
	items: dsl(z.array(FigureSchema)),
});

export const TagNodeSchema = baseNode.extend({
	label: z.string(),
	color: dsl(z.enum(['default', 'blue', 'green', 'red', 'yellow', 'purple'])).optional(),
	hue: dsl(z.number()).optional(),
	dashed: dsl(z.boolean()).optional(),
});

export const ThresholdValueNodeSchema = baseNode.extend({
	value: dsl(z.union([z.string(), z.number()])).nullable().optional(),
	limit: dsl(z.number()).nullable().optional(),
	exceeded: dsl(z.boolean()).optional(),
	label: z.string().optional(),
	title: z.string().optional(),
});

const TimelineStepSchema = z.object({
	id: z.string(),
	title: z.string(),
	titleContent: z.array(z.unknown()).optional(),
	status: z.unknown(),
	description: z.string().optional(),
	info: z.string().optional(),
});

export const VerticalTimelineNodeSchema = baseNode.extend({
	steps: z.unknown(),
	ariaLabel: z.string().optional(),
	statusLabels: z.unknown().optional(),
	live: dsl(z.boolean()).default(false),
});

export const CodeBlockNodeSchema = baseNode.extend({
	text: z.string(),
	wrap: dsl(z.boolean()).default(false),
	copyable: dsl(z.boolean()).default(true),
	maxHeight: z.string().optional(),
	maxChars: dsl(z.number()).optional(),
	maxLines: dsl(z.number()).optional(),
	copyLabel: z.string().default('Copy'),
	tone: dsl(z.literal('danger')).optional(),
	copyPlacement: dsl(z.enum(['top', 'end'])).optional(),
	ariaLabel: z.string().default('Code block'),
});

export const DateTextNodeSchema = baseNode.extend({
	value: dsl(z.union([z.unknown(), z.string(), z.number()])),
	dateStyle: z.unknown().optional(),
	part: z.unknown().optional(),
	relative: dsl(z.boolean()).optional(),
	milliseconds: dsl(z.boolean()).optional(),
	tone: dsl(z.enum(['default', 'muted', 'danger', 'success', 'warning', 'info'])).optional(),
	size: dsl(z.enum(['xs', 'sm', 'base', 'lg'])).optional(),
});

export const HighlightedTextNodeSchema = baseNode.extend({
	text: z.string(),
	query: z.string().optional(),
	caseSensitive: dsl(z.boolean()).optional(),
	activeMatch: dsl(z.number()).optional(),
});

export const JsonViewerNodeSchema = baseNode.extend({
	row: dsl(z.record(z.string(), z.unknown())).optional(),
	field: z.string().optional(),
	maxHeight: z.string().optional(),
	wrap: dsl(z.boolean()).default(true),
	copyable: dsl(z.boolean()).default(true),
	maxChars: dsl(z.number()).optional(),
	ariaLabel: z.string().default('JSON'),
});

const KeyValueItemSchema = z.object({
	label: z.string(),
	value: z.union([z.string(), z.number()]).optional(),
	node: z.array(z.unknown()).optional(),
	mono: z.boolean().optional(),
	breakAll: z.boolean().optional(),
});

export const KeyValueListNodeSchema = baseNode.extend({
	items: dsl(z.array(KeyValueItemSchema)),
	ariaLabel: z.string().optional(),
	layout: dsl(z.enum(['columns', 'stacked'])).default('columns'),
});

const LogPaneLineSchema = z.object({
	id: z.string().optional(),
	text: z.string(),
	tone: z.unknown().optional(),
	data: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export const LogPaneNodeSchema = baseNode.extend({
	lines: z.unknown(),
	ariaLabel: z.string().optional(),
	ariaLive: dsl(z.enum(['off', 'polite'])).optional(),
	follow: dsl(z.boolean()).optional(),
	defaultFollow: dsl(z.boolean()).optional(),
	showFollowToggle: dsl(z.boolean()).optional(),
	search: dsl(z.union([z.boolean(), z.literal('external')])).optional(),
	searchMode: dsl(z.enum(['highlight', 'filter'])).optional(),
	query: z.string().optional(),
	activeMatch: dsl(z.number()).optional(),
	variant: dsl(z.enum(['bordered', 'bare'])).optional(),
	textClassName: z.string().optional(),
	ink: z.unknown().optional(),
	fillHeight: dsl(z.union([z.boolean(), z.literal('parent')])).optional(),
	fillOffset: dsl(z.union([z.number(), z.string()])).optional(),
	height: dsl(z.union([z.number(), z.string()])).optional(),
	emptyText: dsl(z.array(z.unknown())).optional(),
	scrollToLine: dsl(z.union([z.number(), z.string()])).optional(),
	stripAnsi: dsl(z.boolean()).optional(),
	maxLines: dsl(z.number()).optional(),
});

export const MarkdownNodeSchema = baseNode.extend({
	text: z.string().optional(),
	maxHeight: z.string().optional(),
	collapsed: dsl(z.boolean()).optional(),
	allowImages: dsl(z.boolean()).optional(),
	maxChars: dsl(z.number()).optional(),
	breaks: dsl(z.boolean()).default(false),
});

export const RelativeDateNodeSchema = baseNode.extend({
	date: dsl(z.union([z.unknown(), z.string(), z.number()])),
	className: z.string().optional(),
	live: dsl(z.boolean()).default(true),
	tooltip: dsl(z.boolean()).default(true),
	format: z.string().optional(),
});

export const TextNodeSchema = baseNode.extend({
	text: z.string(),
	tone: dsl(z.enum(['default', 'muted', 'danger', 'success', 'warning', 'info', 'inherit'])).optional(),
	size: dsl(z.enum(['inherit', 'xs', 'sm', 'base', 'lg'])).optional(),
	weight: dsl(z.enum(['medium', 'semibold', 'bold'])).optional(),
	wrap: dsl(z.enum(['words', 'anywhere', 'fit', 'never', 'preserve'])).optional(),
	'aria-describedby': z.string().optional(),
	mono: dsl(z.boolean()).optional(),
	italic: dsl(z.boolean()).optional(),
	inlineCode: dsl(z.boolean()).optional(),
	truncate: dsl(z.boolean()).optional(),
	tooltip: dsl(z.union([z.string(), z.literal(false)])).optional(),
	maxWidth: dsl(z.enum(['4xs', '3xs', '2xs', 'xs', 'sm', 'md', 'lg', 'xl'])).optional(),
	items: dsl(z.array(z.unknown())).optional(),
	live: dsl(z.union([z.boolean(), z.literal('assertive')])).optional(),
	heading: dsl(z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)])).optional(),
	visuallyHidden: dsl(z.boolean()).optional(),
	tabular: dsl(z.boolean()).optional(),
	reserve: dsl(z.enum(['8ch', '10ch', '12ch', '16ch'])).optional(),
	focusable: dsl(z.boolean()).optional(),
	block: dsl(z.boolean()).optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
});

export const TimeBrushNodeSchema = baseNode.extend({
	data: dsl(z.array(z.unknown())).optional(),
	xKey: z.string().default('t'),
	valueKey: z.string(),
	kind: dsl(z.enum(['line', 'bars'])).default('line'),
	domain: dsl(z.array(z.number())).optional(),
	initialWindow: dsl(z.array(z.number())).optional(),
	syncGroup: z.string().default('default'),
	height: dsl(z.number()).default(56),
	yAxisWidth: dsl(z.number()).default(56),
	marginRight: dsl(z.number()).default(16),
});

const TimeSeriesSeriesSchema = z.object({
	key: z.string(),
	name: z.string(),
	color: z.string().optional(),
	width: z.number().default(2),
	dots: z.number().default(0),
	pointColorKey: z.string().optional(),
	detailKey: z.string().optional(),
	gapDash: z.boolean().default(true),
	legend: z.boolean().default(true),
	kind: z.enum(['line', 'area', 'bar']).default('line'),
	fromKey: z.string().optional(),
	decimals: z.number().optional(),
	showValue: z.boolean().default(true),
	axis: z.enum(['left', 'right']).default('left'),
});

const TimeSeriesBandSchema = z.object({
	from: z.number(),
	to: z.number(),
	color: z.string(),
	opacity: z.number().default(0.12),
	label: z.string().optional(),
});

const TimeSeriesRangeAreaSchema = z.object({
	lowKey: z.string().optional(),
	highKey: z.string().optional(),
	name: z.string(),
	color: z.string(),
	opacity: z.number().default(0.15),
	legend: z.boolean().default(true),
});

const TimeSeriesLegendItemSchema = z.object({
	label: z.string(),
	color: z.string(),
});

export const TimeSeriesChartNodeSchema = baseNode.extend({
	data: dsl(z.array(z.unknown())).optional(),
	xKey: z.string().default('t'),
	domain: dsl(z.array(z.number())).optional(),
	initialWindow: dsl(z.array(z.number())).optional(),
	series: dsl(z.array(z.unknown())),
	bands: dsl(z.array(z.unknown())).optional(),
	rangeAreas: dsl(z.array(z.unknown())).optional(),
	legendItems: dsl(z.array(z.unknown())).optional(),
	gapDashAfterDays: dsl(z.number()).optional(),
	syncGroup: z.string().default('default'),
	title: z.string().optional(),
	height: dsl(z.number()).default(220),
	yUnit: z.string().optional(),
	yFormat: dsl(z.enum(['number', 'clock'])).default('number'),
	yDecimals: dsl(z.number()).default(1),
	yIncludeZero: dsl(z.boolean()).default(false),
	yAxisWidth: dsl(z.number()).default(56),
	marginRight: dsl(z.number()).default(16),
	emptyMessage: z.string().default('No data in this period'),
	xFormat: dsl(z.enum(['date', 'time', 'datetime'])).default('date'),
	yRightFormat: dsl(z.enum(['number', 'clock'])).default('number'),
	yRightUnit: z.string().optional(),
	yRightDecimals: dsl(z.number()).default(1),
	yRightIncludeZero: dsl(z.boolean()).optional(),
	yRightAxisWidth: dsl(z.number()).default(56),
});

const FormMessageSchema = z.object({
	severity: z.enum(['info', 'warning', 'error']),
	text: z.string(),
	field: z.string().optional(),
	blocks: z.boolean().optional(),
});

export const FormNodeSchema = baseNode.extend({
	fields: dsl(z.array(z.unknown())).optional(),
	actions: dsl(z.array(z.unknown())).optional(),
	initialData: dsl(z.record(z.string(), z.unknown())).optional(),
	messages: dsl(z.array(FormMessageSchema)).optional(),
	stickyActions: dsl(z.boolean()).optional(),
});

export const FormMessagesNodeSchema = baseNode.extend({
	className: z.string().optional(),
});

export const UnsavedBadgeNodeSchema = baseNode.extend({
	hasChanges: dsl(z.boolean()).optional(),
});

export const ButtonCancelNodeSchema = baseNode.extend({
	label: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
});

export const ButtonSaveNodeSchema = baseNode.extend({
	label: z.string().optional(),
	isPending: dsl(z.boolean()).optional(),
	hasChanges: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	loadingStyle: dsl(z.enum(['orbit', 'none'])).default('orbit'),
});

export const ButtonSubmitNodeSchema = baseNode.extend({
	label: z.string().optional(),
	variant: dsl(z.enum(['primary', 'danger', 'success', 'secondary'])).optional(),
	pendingLabel: z.string().optional(),
	size: dsl(z.enum(['xs', 'sm', 'md'])).optional(),
	requireChanges: dsl(z.boolean()).optional(),
	loadingStyle: dsl(z.enum(['orbit', 'none'])).default('orbit'),
});

export const CronBuilderNodeSchema = baseNode.extend({
	value: z.string(),
});

export const DatePickerNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	minDate: z.unknown().optional(),
	maxDate: z.unknown().optional(),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	dateFormat: z.string().optional(),
});

const DateRangeSchema = z.object({
	from: z.unknown().nullable(),
	to: z.unknown().nullable(),
});

export const DateRangePickerNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	minDate: z.unknown().optional(),
	maxDate: z.unknown().optional(),
	placeholder: z.string().optional(),
	dateFormat: z.string().optional(),
	open: dsl(z.boolean()).optional(),
});

export const TimePickerNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	is12Hour: dsl(z.boolean()).optional(),
	minuteStep: dsl(z.number()).optional(),
	disabled: dsl(z.boolean()).optional(),
	placeholder: z.string().optional(),
	open: dsl(z.boolean()).optional(),
});

const FieldAsyncSelectOptionSchema = z.object({
	label: z.string(),
	value: z.string(),
});

export const FieldAsyncSelectNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	name: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	placeholder: z.string().optional(),
	debounceMs: dsl(z.number()).optional(),
	noOptionsMessage: z.string().optional(),
});

const FieldAutocompleteOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
});

export const FieldAutocompleteNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	options: dsl(z.array(FieldAutocompleteOptionSchema)),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	showAllOnFocus: dsl(z.boolean()).optional(),
	strict: dsl(z.boolean()).optional(),
});

export const FieldDateNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	minDate: z.unknown().optional(),
	maxDate: z.unknown().optional(),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	dateFormat: z.string().optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
});

export const FieldDateRangeNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	minDate: z.unknown().optional(),
	maxDate: z.unknown().optional(),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	dateFormat: z.string().optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
});

export const FieldDateTimeNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	minDate: z.unknown().optional(),
	maxDate: z.unknown().optional(),
	datePlaceholder: z.string().optional(),
	timePlaceholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	dateFormat: z.string().optional(),
	is12Hour: dsl(z.boolean()).optional(),
	minuteStep: dsl(z.number()).optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	open: dsl(z.boolean()).optional(),
});

const KeyValueRowSchema = z.object({
	key: z.string(),
	value: z.string(),
});

export const FieldKeyValueListNodeSchema = baseNode.extend({
	label: z.string(),
	description: z.string().optional(),
	rows: dsl(z.array(KeyValueRowSchema)),
	keyLabel: z.string(),
	valueLabel: z.string(),
	keyPlaceholder: z.string(),
	valuePlaceholder: z.string(),
	keyType: dsl(z.enum(['text', 'number'])).default('text'),
	addLabel: z.string(),
	disabled: dsl(z.boolean()).default(false),
});

const FieldMultiSelectOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
});

export const FieldMultiSelectNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	name: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	options: dsl(z.array(FieldMultiSelectOptionSchema)),
	placeholder: z.string().optional(),
	maxSelected: dsl(z.number()).optional(),
});

export const FieldNumberNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	min: dsl(z.number()).optional(),
	max: dsl(z.number()).optional(),
	suffix: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	unlimited: z.string().optional(),
	unlimitedValue: dsl(z.boolean()).optional(),
});

export const FieldReadOnlyNodeSchema = baseNode.extend({
	wrap: dsl(z.enum(['anywhere', 'words'])).optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	value: z.string(),
	mono: dsl(z.boolean()).optional(),
	copyable: dsl(z.boolean()).optional(),
});

const FieldSelectOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
});

export const FieldSelectNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	options: dsl(z.array(FieldSelectOptionSchema)),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	busy: dsl(z.boolean()).default(false),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	hideLabel: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['md', 'sm'])).optional(),
});

export const FieldTagsNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	name: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	placeholder: z.string().optional(),
	maxTags: dsl(z.number()).optional(),
	allowDuplicates: dsl(z.boolean()).default(false),
	suggestions: dsl(z.array(z.string())).optional(),
	maxSuggestions: dsl(z.number()).default(8),
	listLabel: z.string().default('Tag suggestions'),
	addAction: z.string().optional(),
	removeAction: z.string().optional(),
	actionParams: dsl(z.record(z.string(), z.unknown())).optional(),
	actionPending: dsl(z.record(z.string(), z.boolean())).optional(),
});

export const FieldTextNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	hideLabel: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['md', 'sm'])).optional(),
	width: dsl(z.enum(['sm', 'md', 'lg', 'full'])).optional(),
	look: dsl(z.enum(['field', 'bare', 'inherit'])).default('field'),
	mono: dsl(z.boolean()).optional(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	readOnly: dsl(z.boolean()).optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	icon: dsl(z.array(z.unknown())).optional(),
	counter: z.string().optional(),
	title: z.string().optional(),
	ref: z.unknown().optional(),
	onKeyDown: z.unknown().optional(),
	onBlur: z.unknown().optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
	ariaDescribedBy: z.string().optional(),
	invalid: dsl(z.boolean()).default(false),
	spellCheck: dsl(z.boolean()).optional(),
	autoComplete: z.string().optional(),
	combobox: dsl(z.object({
		expanded: z.boolean(),
		controls: z.string(),
		activeDescendant: z.string().optional(),
		autocomplete: z.enum(['list', 'none', 'both', 'inline']).optional(),
	})).optional(),
});

export const FieldTextareaNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	rows: dsl(z.number()).optional(),
	mono: dsl(z.boolean()).optional(),
	placeholder: z.string().optional(),
	readOnly: dsl(z.boolean()).optional(),
	disabled: dsl(z.boolean()).optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	hideLabel: dsl(z.boolean()).default(false),
	bare: dsl(z.boolean()).default(false),
	look: dsl(z.enum(['field', 'bare', 'inherit'])).default('field'),
	maxLength: dsl(z.number()).optional(),
	invalid: dsl(z.boolean()).default(false),
	busy: dsl(z.boolean()).default(false),
	autoGrow: dsl(z.boolean()).default(false),
	maxRows: dsl(z.number()).default(8),
	onKeyDown: z.unknown().optional(),
	onPaste: z.unknown().optional(),
	elementRef: z.unknown().optional(),
});

export const FieldTimeNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	is12Hour: dsl(z.boolean()).optional(),
	minuteStep: dsl(z.number()).optional(),
	placeholder: z.string().optional(),
	disabled: dsl(z.boolean()).optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
});

export const FieldWrapperNodeSchema = baseNode.extend({
	label: z.string(),
	description: z.string().optional(),
	helpText: z.string().optional(),
	required: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	empty: dsl(z.boolean()).optional(),
	id: z.string().optional(),
	hideLabel: dsl(z.boolean()).optional(),
	items: dsl(z.array(z.unknown())).optional(),
});

export const ActionBarNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	className: z.string().optional(),
});

export const CardActionsNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	className: z.string().optional(),
});

export const DialogFooterNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	className: z.string().optional(),
});

export const TableRowActionsNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	className: z.string().optional(),
});

export const CardNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	className: z.string().optional(),
	padding: dsl(z.enum(['none', 'sm', 'md', 'lg'])).optional(),
	shadow: dsl(z.boolean()).optional(),
	border: dsl(z.boolean()).optional(),
	square: dsl(z.boolean()).default(false),
	header: dsl(z.array(z.unknown())).optional(),
	ribbonLabel: z.string().optional(),
	ribbonIcon: dsl(z.union([z.unknown(), z.unknown()])).optional(),
	ribbonVariant: dsl(z.enum(['default', 'primary', 'success', 'warning', 'danger', 'info'])).optional(),
	ribbonTitle: z.string().optional(),
	ribbonClassName: z.string().optional(),
	footer: dsl(z.array(z.unknown())).optional(),
	ariaLabel: z.string().optional(),
	fill: dsl(z.boolean()).default(false),
	sticky: dsl(z.boolean()).default(false),
	maxHeight: dsl(z.enum(['viewport', 'viewport-3/4', 'viewport-1/2'])).optional(),
});

const StatTileTrendSchema = z.object({
	value: z.number(),
	direction: z.enum(['up', 'down', 'neutral']),
	label: z.string().optional(),
});

export const StatTileNodeSchema = baseNode.extend({
	label: z.string(),
	value: dsl(z.union([z.string(), z.number()])),
	trend: dsl(StatTileTrendSchema).optional(),
	icon: dsl(z.array(z.unknown())).optional(),
	loading: dsl(z.boolean()).optional(),
	className: z.string().optional(),
	href: z.string().optional(),
	external: dsl(z.boolean()).optional(),
	nowrap: dsl(z.boolean()).default(false),
	compact: dsl(z.boolean()).default(false),
	fill: dsl(z.boolean()).default(false),
});

export const SurfaceLevelNodeSchema = baseNode.extend({
	level: dsl(z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)])).default(1),
	className: z.string().optional(),
	items: dsl(z.array(z.unknown())).optional(),
});

export const ThemeScopeNodeSchema = baseNode.extend({
	theme: dsl(z.enum(['light', 'dark'])),
	surface: dsl(z.enum(['page', 'panel', 'none'])).optional(),
	tokens: dsl(z.record(z.string(), z.string())).optional(),
	className: z.string().optional(),
	items: dsl(z.array(z.unknown())).optional(),
});

export const CollapsibleNodeSchema = baseNode.extend({
	title: z.string().optional(),
	header: dsl(z.array(z.unknown())).optional(),
	defaultOpen: dsl(z.boolean()).optional(),
	open: dsl(z.boolean()).optional(),
	expandable: dsl(z.boolean()).optional(),
	id: z.string().optional(),
	padding: dsl(z.enum(['none', 'sm', 'md'])).optional(),
	bare: dsl(z.boolean()).default(false),
	marker: dsl(z.array(z.unknown())).optional(),
	wrap: dsl(z.boolean()).default(false),
	trailing: dsl(z.array(z.unknown())).optional(),
	tooltip: dsl(z.array(z.unknown())).optional(),
	look: dsl(z.enum(['plain', 'panel'])).default('plain'),
	items: dsl(z.array(z.unknown())).optional(),
});

export const PageContentNodeSchema = baseNode.extend({
	sections: dsl(z.array(z.unknown())).optional(),
	maxWidth: dsl(z.enum(['sm', 'md', 'lg', 'xl', '2xl', 'full'])).default('xl'),
});

export const PageSectionNodeSchema = baseNode.extend({
	title: z.string(),
	actions: dsl(z.array(z.unknown())).optional(),
	items: dsl(z.array(z.unknown())).optional(),
	className: z.string().optional(),
});

export const SectionNodeSchema = baseNode.extend({
	id: z.string().optional(),
	title: z.string().optional(),
	level: dsl(z.union([z.literal(2), z.literal(3)])).default(2),
	hint: z.string().optional(),
	icon: dsl(z.union([z.unknown(), z.unknown()])).optional(),
	count: dsl(z.union([z.number(), z.string()])).optional(),
	actions: dsl(z.array(z.unknown())).optional(),
	fill: dsl(z.boolean()).default(false),
	boxed: dsl(z.boolean()).default(false),
	items: dsl(z.array(z.unknown())).optional(),
});

export const NavBarNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	className: z.string().optional(),
});

export const ScrollAreaNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
	scheme: dsl(z.enum(['auto', 'dark', 'light'])).optional(),
	axis: dsl(z.enum(['vertical', 'horizontal', 'both'])).optional(),
	fill: dsl(z.boolean()).default(false),
	ariaLabel: z.string().optional(),
	focusable: dsl(z.boolean()).default(false),
	maxHeight: dsl(z.enum(['sm', 'md', 'lg'])).optional(),
	padding: dsl(z.enum(['sm', 'md', 'lg'])).optional(),
	className: z.string().optional(),
});

export const SplitLayoutNodeSchema = baseNode.extend({
	main: dsl(z.array(z.unknown())).optional(),
	side: dsl(z.array(z.unknown())).optional(),
	sidePosition: dsl(z.enum(['right', 'left'])).optional(),
	sideWidth: dsl(z.enum(['narrow', 'normal', 'wide'])).optional(),
	sticky: dsl(z.boolean()).optional(),
	stickyTop: dsl(z.enum(['top-0', 'top-4', 'top-16', 'top-32', 'shell-bar'])).optional(),
	gap: z.unknown().optional(),
	sideFirstWhenStacked: dsl(z.boolean()).optional(),
});

export const SplitPaneNodeSchema = baseNode.extend({
	list: dsl(z.array(z.unknown())).optional(),
	detail: dsl(z.array(z.unknown())).optional(),
	detailOpen: dsl(z.boolean()),
	storageKey: z.string(),
	defaultShare: dsl(z.number()).optional(),
	maxShare: dsl(z.number()).optional(),
	separatorLabel: z.string().optional(),
	listLabel: z.string().optional(),
	detailLabel: z.string().optional(),
});

export const DividerNodeSchema = baseNode.extend({
	orientation: dsl(z.enum(['horizontal', 'vertical'])).optional(),
	label: z.string().optional(),
	className: z.string().optional(),
});

const HorizontalStackColumnSchema = z.object({
	min: z.number(),
	max: z.number(),
	unit: z.enum(['rem', 'fr']).default('rem'),
});

export const HorizontalStackNodeSchema = baseNode.extend({
	hiddenBelow: z.unknown().optional(),
	gap: dsl(z.enum(['gap-0', 'gap-0.5', 'gap-1', 'gap-1.5', 'gap-2', 'gap-2.5', 'gap-3', 'gap-4', 'gap-5', 'gap-6', 'gap-7', 'gap-8', 'gap-9', 'gap-10', 'gap-12', 'gap-16'])).optional(),
	breakWords: dsl(z.boolean()).default(false),
	gapX: dsl(z.enum(['gap-0', 'gap-0.5', 'gap-1', 'gap-1.5', 'gap-2', 'gap-2.5', 'gap-3', 'gap-4', 'gap-5', 'gap-6', 'gap-7', 'gap-8', 'gap-9', 'gap-10', 'gap-12', 'gap-16'])).optional(),
	gapY: dsl(z.enum(['gap-0', 'gap-0.5', 'gap-1', 'gap-1.5', 'gap-2', 'gap-2.5', 'gap-3', 'gap-4', 'gap-5', 'gap-6', 'gap-7', 'gap-8', 'gap-9', 'gap-10', 'gap-12', 'gap-16'])).optional(),
	align: dsl(z.enum(['items-start', 'items-center', 'items-end', 'items-stretch', 'items-baseline'])).optional(),
	justify: dsl(z.enum(['justify-start', 'justify-center', 'justify-end', 'justify-between', 'justify-around', 'justify-evenly'])).optional(),
	fill: dsl(z.boolean()).default(false),
	wrap: dsl(z.boolean()).default(false),
	oneLine: dsl(z.boolean()).default(false),
	reserveControlHeight: dsl(z.boolean()).default(false),
	columns: z.unknown().optional(),
	minColumn: dsl(z.number()).optional(),
	as: z.unknown().optional(),
	role: z.unknown().optional(),
	ariaLabel: z.string().optional(),
	ariaLevel: dsl(z.number()).optional(),
	ariaSelected: dsl(z.boolean()).optional(),
	id: z.string().optional(),
	padding: z.unknown().optional(),
	paddingX: z.unknown().optional(),
	paddingY: z.unknown().optional(),
	paddingTop: z.unknown().optional(),
	paddingBottom: z.unknown().optional(),
	elementRef: z.unknown().optional(),
	group: dsl(z.boolean()).optional(),
	reveal: dsl(z.boolean()).optional(),
	dimmed: dsl(z.boolean()).optional(),
	'aria-describedby': z.string().optional(),
	items: dsl(z.array(z.unknown())).optional(),
	itemSizes: dsl(z.array(z.enum(['fixed', 'flex', 'auto', 'shrink', 'end']).optional())).optional(),
});

export const VerticalStackNodeSchema = baseNode.extend({
	gap: dsl(z.enum(['gap-0', 'gap-0.5', 'gap-1', 'gap-1.5', 'gap-2', 'gap-2.5', 'gap-3', 'gap-4', 'gap-5', 'gap-6', 'gap-7', 'gap-8', 'gap-9', 'gap-10', 'gap-12', 'gap-16'])).optional(),
	breakWords: dsl(z.boolean()).default(false),
	gapX: dsl(z.enum(['gap-0', 'gap-0.5', 'gap-1', 'gap-1.5', 'gap-2', 'gap-2.5', 'gap-3', 'gap-4', 'gap-5', 'gap-6', 'gap-7', 'gap-8', 'gap-9', 'gap-10', 'gap-12', 'gap-16'])).optional(),
	gapY: dsl(z.enum(['gap-0', 'gap-0.5', 'gap-1', 'gap-1.5', 'gap-2', 'gap-2.5', 'gap-3', 'gap-4', 'gap-5', 'gap-6', 'gap-7', 'gap-8', 'gap-9', 'gap-10', 'gap-12', 'gap-16'])).optional(),
	align: z.unknown().optional(),
	divided: dsl(z.boolean()).default(false),
	indent: z.unknown().optional(),
	ruleHue: dsl(z.number()).optional(),
	tint: z.unknown().optional(),
	anchor: dsl(z.boolean()).default(false),
	hidden: dsl(z.boolean()).optional(),
	dimmed: dsl(z.boolean()).optional(),
	fill: dsl(z.boolean()).default(false),
	sticky: dsl(z.boolean()).default(false),
	as: z.unknown().optional(),
	role: z.unknown().optional(),
	ariaLabel: z.string().optional(),
	ariaLevel: dsl(z.number()).optional(),
	ariaSelected: dsl(z.boolean()).optional(),
	id: z.string().optional(),
	padding: z.unknown().optional(),
	paddingX: z.unknown().optional(),
	paddingY: z.unknown().optional(),
	paddingTop: z.unknown().optional(),
	paddingBottom: z.unknown().optional(),
	elementRef: z.unknown().optional(),
	group: dsl(z.boolean()).optional(),
	reveal: dsl(z.boolean()).optional(),
	'aria-describedby': z.string().optional(),
	items: dsl(z.array(z.unknown())).optional(),
});

export const BackLinkNodeSchema = baseNode.extend({
	to: z.string().optional(),
	label: z.string().optional(),
	inline: dsl(z.boolean()).default(false),
	items: dsl(z.array(z.unknown())).optional(),
	maxWidth: z.unknown().optional(),
});

export const BreadcrumbNodeSchema = baseNode.extend({
	currentPath: z.string(),
});

export const ButtonLinkNodeSchema = baseNode.extend({
	to: z.string(),
	label: z.string(),
	icon: dsl(z.array(z.unknown())).optional(),
	variant: dsl(z.enum(['primary', 'secondary', 'danger', 'danger-outline', 'neutral', 'success', 'link'])).optional(),
	size: dsl(z.enum(['sm', 'md'])).optional(),
	underline: dsl(z.enum(['hover', 'always'])).optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
});

export const LinkNodeSchema = baseNode.extend({
	href: z.string(),
	label: z.string(),
	external: dsl(z.boolean()).optional(),
	externalIcon: dsl(z.boolean()).default(true),
	sameTab: dsl(z.boolean()).default(false),
	variant: dsl(z.enum(['default', 'muted', 'danger', 'inherit'])).optional(),
	size: dsl(z.enum(['sm', 'inherit'])).optional(),
	items: dsl(z.array(z.unknown())).optional(),
});

const PageTabDefSchema = z.object({
	id: z.string(),
	label: z.string(),
	children: z.array(z.unknown()).optional(),
});

export const PageTabsNodeSchema = baseNode.extend({
	tabs: dsl(z.array(PageTabDefSchema)),
	activeTab: z.string().optional(),
	urlParam: z.string().optional(),
	urlState: dsl(z.boolean()).default(true),
});

const StepperStepSchema = z.object({
	label: z.string(),
	description: z.string().optional(),
	items: z.array(z.unknown()).optional(),
});

export const StepperNodeSchema = baseNode.extend({
	steps: dsl(z.array(StepperStepSchema)),
	completedLabel: z.string().optional(),
	className: z.string().optional(),
});

const TabDefSchema = z.object({
	key: z.string(),
	label: z.string(),
	count: z.number().optional(),
	attention: z.boolean().default(false),
	children: z.array(z.unknown()).optional(),
});

export const TabsNodeSchema = baseNode.extend({
	tabs: dsl(z.array(TabDefSchema)),
	defaultTab: z.string().optional(),
	value: z.string().optional(),
	urlParam: z.string().optional(),
	urlState: dsl(z.boolean()).default(true),
	ariaLabel: z.string().optional(),
	fill: dsl(z.boolean()).optional(),
	wrap: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['md', 'sm'])).default('md'),
	padding: dsl(z.enum(['sm', 'md', 'lg'])).optional(),
	panelId: z.string().optional(),
});

const TreeNodeSchema = z.object({
	id: z.string(),
	label: z.string(),
	icon: z.array(z.unknown()).optional(),
	children: z.array(z.unknown()).optional(),
	disabled: z.boolean().optional(),
	data: z.unknown().optional(),
});

export const TreeViewNodeSchema = baseNode.extend({
	nodes: dsl(z.array(TreeNodeSchema)),
	selectedId: z.string().optional(),
	defaultExpandedIds: dsl(z.array(z.string())).optional(),
	expandedIds: dsl(z.array(z.string())).optional(),
	className: z.string().optional(),
});

export const ConfirmDialogNodeSchema = baseNode.extend({
	open: dsl(z.boolean()),
	title: z.string(),
	message: dsl(z.array(z.unknown())).optional(),
	confirmLabel: z.string().optional(),
	confirmVariant: dsl(z.enum(['danger', 'primary'])).optional(),
	busy: dsl(z.boolean()).optional(),
	error: z.string().optional(),
	initialFocus: dsl(z.enum(['confirm', 'cancel'])).optional(),
});

const ContextMenuItemSchema = z.object({
	label: z.string(),
	icon: z.array(z.unknown()).optional(),
	disabled: z.boolean().optional(),
	danger: z.boolean().optional(),
	separator: z.boolean().optional(),
	heading: z.boolean().optional(),
});

export const ContextMenuNodeSchema = baseNode.extend({
	trigger: dsl(z.array(z.unknown())).optional(),
	anchorPoint: dsl(z.object({
		x: z.number(),
		y: z.number(),
	})).optional(),
	items: dsl(z.array(ContextMenuItemSchema)),
	side: dsl(z.enum(['top', 'right', 'bottom', 'left'])).optional(),
	align: dsl(z.enum(['start', 'center', 'end'])).optional(),
	open: dsl(z.boolean()).optional(),
});

export const DialogNodeSchema = baseNode.extend({
	title: z.string(),
	titleContent: dsl(z.array(z.unknown())).optional(),
	trigger: dsl(z.array(z.unknown())).optional(),
	open: dsl(z.boolean()).optional(),
	items: dsl(z.array(z.unknown())).optional(),
	actions: dsl(z.array(z.unknown())).optional(),
	size: dsl(z.enum(['sm', 'md', 'lg', 'xl'])).optional(),
	dismissible: dsl(z.boolean()).optional(),
	descriptionId: z.string().optional(),
	dirty: dsl(z.boolean()).default(false),
	discardPrompt: z.string().default('Discard changes?'),
	keepEditingLabel: z.string().default('Keep editing'),
	discardLabel: z.string().default('Discard'),
	phoneFullScreen: dsl(z.boolean()).default(false),
	alert: z.string().optional(),
});

export const DialogButtonNodeSchema = baseNode.extend({
	label: z.string(),
	variant: dsl(z.enum(['primary', 'secondary', 'danger', 'danger-outline', 'success', 'ghost'])).optional(),
	action: z.string().optional(),
	params: dsl(z.record(z.string(), z.unknown())).optional(),
	body: dsl(z.record(z.string(), z.unknown())).optional(),
	closesDialog: dsl(z.boolean()).optional(),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
	actionPending: dsl(z.record(z.string(), z.boolean())).optional(),
});

export const DialogCancelNodeSchema = baseNode.extend({
	label: z.string().default('Cancel'),
	disabled: dsl(z.boolean()).optional(),
	disabledReason: z.string().optional(),
});

export const DialogFormNodeSchema = baseNode.extend({
	title: z.string(),
	visible: z.unknown(),
	initialData: dsl(z.record(z.string(), z.unknown())).nullable().optional(),
	fields: dsl(z.array(z.unknown())).optional(),
	size: dsl(z.enum(['sm', 'md', 'lg', 'xl'])).optional(),
});

export const DrawerNodeSchema = baseNode.extend({
	open: dsl(z.boolean()),
	side: dsl(z.enum(['left', 'right', 'bottom'])).optional(),
	title: z.string().optional(),
	footer: dsl(z.array(z.unknown())).optional(),
	items: dsl(z.array(z.unknown())).optional(),
	size: dsl(z.enum(['sm', 'md', 'lg'])).optional(),
	hideCloseButton: dsl(z.boolean()).optional(),
});

export const PopoverNodeSchema = baseNode.extend({
	trigger: dsl(z.array(z.unknown())).optional(),
	anchorPoint: dsl(z.object({
		x: z.number(),
		y: z.number(),
	})).optional(),
	items: dsl(z.array(z.unknown())).optional(),
	side: dsl(z.enum(['top', 'right', 'bottom', 'left'])).optional(),
	align: dsl(z.enum(['start', 'center', 'end'])).optional(),
	open: dsl(z.boolean()).optional(),
	className: z.string().optional(),
	focusOnOpen: z.string().optional(),
	ariaLabel: z.string().optional(),
	padded: dsl(z.union([z.boolean(), z.literal('sm')])).optional(),
	width: z.unknown().optional(),
	maxHeight: dsl(z.literal('screen')).optional(),
});

export const ToastProviderNodeSchema = baseNode.extend({
	items: dsl(z.array(z.unknown())).optional(),
});

const TooltipRowSchema = z.object({
	label: z.string(),
	value: z.array(z.unknown()).optional(),
	clamp: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
});

export const TooltipNodeSchema = baseNode.extend({
	content: dsl(z.array(z.unknown())).optional(),
	rows: dsl(z.array(TooltipRowSchema)).optional(),
	maxWidth: z.unknown().optional(),
	side: dsl(z.enum(['top', 'right', 'bottom', 'left'])).optional(),
	align: dsl(z.enum(['start', 'center', 'end'])).optional(),
	delay: dsl(z.number()).optional(),
	describe: dsl(z.boolean()).optional(),
	shrinkable: dsl(z.boolean()).optional(),
	capped: dsl(z.boolean()).optional(),
	fill: dsl(z.boolean()).optional(),
	className: z.string().optional(),
	items: dsl(z.array(z.unknown())).optional(),
});

export const BulkActionsToolbarNodeSchema = baseNode.extend({
	selectedCount: dsl(z.number()),
	items: dsl(z.array(z.unknown())).optional(),
	floating: dsl(z.boolean()).optional(),
	minSelected: dsl(z.number()).optional(),
	insetStart: dsl(z.number()).optional(),
	reserveVariable: z.string().optional(),
});

const ColumnRenderContextSchema = z.object({
	dates: z.unknown(),
});

const ActionDefSchema = z.object({
	label: z.string(),
	icon: z.array(z.unknown()).optional(),
	variant: z.enum(['primary', 'danger', 'danger-outline', 'ghost', 'success']).optional(),
	action: z.string(),
	condition: z.string().optional(),
	enabledWhen: z.string().optional(),
	disabledReason: z.string().optional(),
});

const TableColumnSchema = z.object({
	key: z.string(),
	label: z.string(),
	mono: z.boolean().optional(),
	muted: z.boolean().optional(),
	format: z.enum(['datetime', 'date', 'time', 'bytes', 'ms']).optional(),
	dateStyle: z.unknown().optional(),
	width: z.number().optional(),
	truncate: z.boolean().optional(),
	nowrap: z.boolean().optional(),
	wrap: z.enum(['anywhere', 'words']).optional(),
	sortable: z.boolean().optional(),
	isActions: z.boolean().optional(),
	actions: z.array(ActionDefSchema).optional(),
	isLink: z.boolean().optional(),
	linkPosition: z.enum(['start', 'end']).optional(),
});

export const DataTableNodeSchema = baseNode.extend({
	rows: dsl(z.array(z.unknown())),
	columns: dsl(z.array(z.unknown())),
	loading: dsl(z.boolean()).optional(),
	refreshing: dsl(z.boolean()).optional(),
	emptyMessage: z.string().optional(),
	navigateTo: z.string().optional(),
	filtersTop: dsl(z.array(z.unknown())).optional(),
	filters: dsl(z.array(z.unknown())).optional(),
	id: z.string().optional(),
	ariaLabel: z.string().optional(),
	rowKey: z.string().optional(),
	sortCol: z.string().optional(),
	sortDir: dsl(z.enum(['asc', 'desc'])).optional(),
	defaultFilters: dsl(z.record(z.string(), z.unknown())).optional(),
	expansion: dsl(z.record(z.string(), z.unknown())).optional(),
	selectable: dsl(z.boolean()).optional(),
	selectableCondition: z.string().optional(),
	notSelectableReason: z.string().optional(),
	notSelectableReasonField: z.string().optional(),
	batchActions: dsl(z.array(z.object({
		label: z.string(),
		action: z.string(),
		variant: z.enum(['primary', 'secondary', 'neutral', 'danger', 'danger-outline', 'ghost', 'success']).optional(),
		keepSelection: z.boolean().optional(),
		appliesTo: z.string().optional(),
		mode: z.enum(['all', 'some']).optional(),
		disabledReason: z.string().optional(),
		options: z.array(z.object({
			id: z.string(),
			label: z.string(),
		})).optional(),
		moreOptions: z.array(z.object({
			id: z.string(),
			label: z.string(),
		})).optional(),
	}))).optional(),
	actionPending: dsl(z.record(z.string(), z.boolean())).optional(),
	actionPendingRows: dsl(z.record(z.string(), z.array(z.string()))).optional(),
	batchActionsPosition: dsl(z.enum(['floating', 'bottom'])).optional(),
	expansionCondition: z.string().optional(),
	expansionMode: dsl(z.enum(['single', 'multiple'])).optional(),
	expandLabel: z.string().optional(),
	collapseLabel: z.string().optional(),
	fontMono: dsl(z.boolean()).optional(),
	fill: dsl(z.boolean()).default(false),
	minWidth: dsl(z.number()).optional(),
});

const FilterBarFilterSchema = z.object({
	key: z.string(),
	label: z.string(),
	value: z.string(),
	active: z.boolean(),
	color: z.string().optional(),
});

export const FilterBarNodeSchema = baseNode.extend({
	search: z.string().optional(),
	filters: dsl(z.array(FilterBarFilterSchema)).optional(),
	placeholder: z.string().optional(),
	className: z.string().optional(),
});

const FilterChipOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	color: z.string().optional(),
});

export const FilterChipsNodeSchema = baseNode.extend({
	bind: z.string(),
	options: dsl(z.array(FilterChipOptionSchema)),
	value: dsl(z.array(z.string())),
	mode: dsl(z.enum(['multi', 'single'])).optional(),
});

export const PaginationNodeSchema = baseNode.extend({
	urlParam: z.string().optional(),
	page: dsl(z.number()).optional(),
	total: dsl(z.number()),
	size: dsl(z.number()),
});

export const SearchBarNodeSchema = baseNode.extend({
	bind: z.string().optional(),
	urlParam: z.string().optional(),
	resetUrlParams: dsl(z.array(z.string())).optional(),
	placeholder: z.string().optional(),
	debounceMs: dsl(z.number()).optional(),
	focusExpand: dsl(z.boolean()).optional(),
	size: dsl(z.enum(['sm', 'md'])).optional(),
	inputRef: z.unknown().optional(),
	onKeyDown: z.unknown().optional(),
	ariaControls: z.string().optional(),
	width: dsl(z.enum(['sm', 'md', 'lg', 'full'])).optional(),
	ariaLabel: z.string().optional(),
	ariaDescribedBy: z.string().optional(),
	invalid: dsl(z.boolean()).default(false),
	onBlur: z.unknown().optional(),
	counter: z.string().optional(),
	data: dsl(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))).optional(),
});

const SortStateSchema = z.object({
	key: z.string(),
	dir: z.enum(['asc', 'desc']),
});

export const SortableColumnNodeSchema = baseNode.extend({
	label: z.string(),
	sortKey: z.string(),
	currentSort: dsl(SortStateSchema).nullable(),
});
