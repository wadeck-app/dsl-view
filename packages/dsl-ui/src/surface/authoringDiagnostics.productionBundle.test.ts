import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Authoring-mistake warnings (an unknown icon, a typo'd size, a malformed column spec) are for developers: a production
// bundle must not carry their message strings, and a production console must not print them. This bundles the
// components that report them the way a consumer app does and looks for a marker string of each message. Each marker
// also has to be found in a development bundle, otherwise the test would pass for the wrong reason (a renamed message).
const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../scripts/bundle-for-test.mjs');

const MODULES = [
	'components/layout/stacks/HorizontalStack.js',
	'components/layout/sections/PageContent.js',
	'components/display/charts/Chart.js',
	'components/table/DataTable.js',
	'components/display/icons/iconByName.js',
	'components/display/header/PageHeader.js',
	'components/navigation/Stepper.js',
	'components/controls/buttons/ActionButton.js',
	'components/controls/buttons/ButtonAction.js',
	'components/controls/buttons/RefreshButton.js',
	'components/controls/selects/CompactSelect.js',
	'components/display/labels/FigureRow.js',
	'components/display/charts/SparklineView.js',
	'components/display/timeseries/TimeSeriesChart.js',
	'components/display/timeseries/TimeBrush.js',
	'components/form/dates/timeStep.js',
	'utils/diagnostics/usableOptions.js',
	'components/form/Form.js',
	'utils/colors/onSolidToken.js',
	'components/layout/shell/AppShell.js',
	'components/display/feedback/AlertCard.js',
	'components/layout/split/ScrollArea.js',
	'components/display/labels/Badge.js',
	'components/table/SearchBar.js',
	'components/overlay/ContextMenu.js',
	'components/controls/buttons/ChipButton.js',
	'components/controls/buttons/TextButton.js',
	'components/layout/sections/Collapsible.js',
	'components/navigation/Tabs.js',
	'components/form/fields/FieldTextarea.js',
	'components/form/fields/FieldText.js',
	'components/overlay/Dialog.js',
	'components/overlay/DialogCancel.js',
];

const MARKERS: Record<string, string> = {
	'unknown choice (warnUnknownChoice: stacks, SearchBar)': 'no style is known for it',
	'Chart xFormat': 'has no effect with xAxisType',
	'PageContent maxWidth': 'unknown maxWidth',
	'unknown icon (iconByName)': 'Supported icons:',
	'DataTable column spec': 'Supported keys for',
	'PageHeader ignored props': 'does not render',
	'Stepper steps shape': 'to be an array of { label, items }',
	'ActionButton without onAction': 'cannot run action',
	'ButtonAction tooltip empty or not a text': 'tooltip must be a non-empty text',
	// Not "Nothing to refresh": the button's own tooltip text says that in production too.
	'RefreshButton without a source': 'it provides `$refresh`',
	'CompactSelect defaultValue not an option': 'is not one of the option values',
	'CompactSelect storageKey not usable': 'it must be a non-empty text (the localStorage key)',
	'CompactSelect storageKey without urlParam': 'only a URL-backed select remembers its choice',
	'CompactSelect stored value not an option': 'The entry is left in place; picking an option replaces it',
	'CompactSelect localStorage refuses': 'the choice is kept in the URL only',
	'FigureRow invalid items': 'An alert is shown instead of the figures',
	'SparklineView invalid points': 'Nothing is drawn.',
	'SparklineView without ariaLabel': 'it is the name a screen reader announces',
	'TimeSeriesChart / TimeBrush invalid props': 'Showing an inline alert instead of',
	'TimePicker minuteStep': 'minuteStep must be a whole number',
	'options without a label (usableOptions)': 'have no text label',
	'missing --color-on-solid token': 'falls back to white meanwhile',
	// AppShell `menuVariant` and `barOnScroll` go through classFor: one message for both ("using X instead").
	'AppShell menuVariant / barOnScroll unknown value (classFor)': 'instead. Allowed values:',
	'AppShell item badge that is not a count': 'No badge is shown for it',
	'AppShell item badge object with a wrong field': 'is not usable as written',
	'AppShell item badge object with nothing to show': 'so there is nothing to show',
	'AppShell resizable menu without resizeLabel': 'needs a name for assistive technology',
	'AppShell garbage menu width in localStorage': 'Ignoring the menu width',
	'AlertCard without a title': 'its close button is unnamed',
	'AlertCard onClose not a function': 'the close button is not drawn',
	'AlertCard meta not a text': 'it is not drawn.',
	'AlertCard progress out of range': 'no bar is drawn.',
	'AlertCard severityLabel not a text': 'the default word is read',
	'ScrollArea maxHeight with fill': 'the parent gives the height, maxHeight is ignored',
	'ScrollArea focusable without ariaLabel': 'a keyboard stop with no name',
	'Badge hue and variant together': 'the hue is drawn, variant is ignored',
	'Badge dashed without a numeric hue': 'the dashed border belongs to a hue',
	'Badge href with onRemove': 'a link badge is not removable',
	// Badge `loadingStyle` goes through warnUnknownChoice, whose text is the 'no style is known for it' marker above.
	'ContextMenu heading without a usable label': 'is a heading without a usable label',
	'ContextMenu heading with props it ignores': 'a heading is only a group name',
	'HorizontalStack reserveControlHeight with a grid': 'the grid row has no minimum height',
	'HorizontalStack reserveControlHeight with oneLine': 'so the row shows part of the second line',
	'ButtonAction / ChipButton unknown popup': 'aria-haspopup is not written',
	'ButtonAction / ChipButton unknown trailingIcon': 'is not a trailing icon: none is drawn',
	'ButtonAction / ChipButton count not a whole number': 'count must be a whole number, 0 or more',
	'ButtonAction trailingIcon or count on an icon-only button': 'is not drawn in an icon-only button',
	'ButtonAction / ChipButton elementRef not a ref': 'elementRef expects a callback or a ref object',
	'ButtonAction / ChipButton data entry unusable': 'cannot be an attribute name',
	'ChipButton ariaExpanded not a boolean': // The message is built from the prop name (booleanOf), so the marker is the shared part.
	'expects true or false (received',
	'Tabs mixing tabs with and without children': 'some tabs have children and some do not',
	'Tabs panelId with children': 'panelId is ignored while the tabs have children',
	'FieldTextarea maxLength not usable': 'maxLength must be a whole number, 1 or more',
	'FieldTextarea invalid / busy not a boolean': 'expects true or false (received',
	'FieldText / FieldTextarea bare and look disagree': 'disagree: bare is the older spelling',
	'ButtonAction / ChipButton / TextButton fullWidth not a boolean': 'expects true or false (received',
	'ChipButton look row with tone or color': 'has no tint: ',
	'TextButton content without ariaLabel': 'content that is not plain text needs an ariaLabel',
	'TextButton disabled without a reason': 'is off without a disabledReason: the user cannot tell why',
	'TextButton label and children both given': 'the label is drawn, the children are ignored',
	'TextButton without label or children': 'has no label and no children',
	'ButtonAction / TextButton ariaControls or label not a text (textOf)': 'expects a text but received',
	'FieldTextarea bare is deprecated': 'bare is deprecated, use look: bare',
	'FieldText look inherit with a size': 'has no text size of its own',
	'icon-only trailingIcon advice': 'Drop iconOnly or trailingIcon',
	'DialogCancel outside a Dialog': 'is not inside a Dialog: it has nothing to request the close of',
	// Dialog `phoneFullScreen` and `alert`, DialogCancel `label` go through booleanOf / textOf: the 'expects true or false (received' and 'expects a text but received' markers above.
	// ChipButton `color` goes through warnUnknownChoice: the 'no style is known for it' marker above.
	// ChipButton `look` goes through classFor: the 'instead. Allowed values:' marker above.
	// Collapsible `look`, FieldText `look` and FieldTextarea `look` go through classFor: the 'instead. Allowed values:' marker above.
};

// Problems that come from the data or the environment at run time keep reporting in production: dropping them would
// hide a failure a user can hit. This is the other half of the policy, so the guard is not "delete every warning".
const RUNTIME_MARKERS: Record<string, string> = {
	'Form onSubmit failure': 'onSubmit failed; the form keeps its values',
	// A storage that refuses is the browser's doing, not a mistake of the author.
	'AppShell menu width not saved': 'Could not remember the menu width',
	// A render-time throw (a React misuse), not an authoring diagnostic: it stays in production.
	'SearchBar without urlParam or value/onChange': 'needs either "urlParam" or both',
	'FigureRow alert text': 'must be a list of { label, value, unit?, href?, trend? }',
};

// esbuild cannot run inside the jsdom test environment, so the bundle is made by a separate Node process.
function bundleOf(nodeEnv: 'production' | 'development'): string {
	return execFileSync(process.execPath, [script, nodeEnv, ...MODULES], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

describe('production bundle of the authoring-mistake warnings', () => {
	it('contains none of the messages', () => {
		const code = bundleOf('production');

		for (const [warning, marker] of Object.entries(MARKERS)) {
			expect(code, warning).not.toContain(marker);
		}
	}, 120_000);

	it('contains every one of them in a development bundle', () => {
		const code = bundleOf('development');

		for (const [warning, marker] of Object.entries(MARKERS)) {
			expect(code, warning).toContain(marker);
		}
	}, 120_000);

	it('keeps the run-time problems in a production bundle', () => {
		const code = bundleOf('production');

		for (const [warning, marker] of Object.entries(RUNTIME_MARKERS)) {
			expect(code, warning).toContain(marker);
		}
	}, 120_000);
});
