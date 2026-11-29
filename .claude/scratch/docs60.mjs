import fs from 'node:fs';

const root = 'C:/Workspace_Tooling/dsl-view/.claude/docs/';

{
	const file = root + 'dsl-renderer-consumer-reference.md';
	let s = fs.readFileSync(file, 'utf8');
	const marker = '| next |';
	const i = s.indexOf(marker);
	if (i < 0) {
		console.error('marker missing');
		process.exit(1);
	}
	const row =
		'| next | `RadioGroup` options take `description` (muted second line, linked with aria-describedby). New `<NativeControlGuard enabled={...}>` (dsl-ui, dev): warns in the console, once per control, when a native `button`, `input`, `select` or `textarea` has a text/background contrast under 4.5:1 (theme switches included) and names the component to use; it logs whatever `NODE_ENV` is, the host decides with `enabled`. |\n';
	s = s.slice(0, i) + row + s.slice(i);
	s +=
		'\n## Use instead of raw elements\n\n' +
		'A host builds its UI from dsl-ui, never from a styled native element: a hand-made control carries none of the theme tokens (a dark-theme button with a border and no text colour was unreadable). Lint: enable `react/no-raw-button`, `react/no-raw-input` and `tailwind/no-button-classname-style-override` from the shared `@wadeck-app/violations-rules` (errors by default on `**/*.tsx`). Runtime: `NativeControlGuard`.\n\n' +
		'| Instead of | Use |\n|---|---|\n' +
		'| `<button>` with text | `ButtonAction` (own handler), `ActionButton` (runs a `$actions` entry), `ButtonSubmit`, `ButtonCancel`, `ButtonLink` |\n' +
		'| `<button>` with an icon | `IconButton` |\n' +
		'| toggle button / chip | `ChipButton`, `SegmentedControl`, `Switch` |\n' +
		'| `<input type="text">`, number, date, textarea, select | `FieldText`, `FieldNumber`, `DatePicker`, `FieldTextarea`, `FieldSelect` (bare control: `inventory.md`) |\n' +
		'| `<input type="radio">` + label list | `RadioGroup` (`options`, `description` per option, `orientation`) |\n' +
		'| `<input type="checkbox">` | `Checkbox`, `FieldCheckbox` |\n' +
		'| coloured pill / status text | `Badge`, `Tag`, `Text` (tone, mono) |\n' +
		'| hand-made banner | `Notice` (or the notifier for an action result) |\n' +
		'| `<a>` | `AppLink`, `ButtonLink` |\n';
	fs.writeFileSync(file, s);
}

{
	const file = root + 'inventory.md';
	let s = fs.readFileSync(file, 'utf8');
	const a = 'Fieldset of Radix radio items with labels bound to one string value';
	if (!s.includes(a)) {
		console.error('radio row missing');
		process.exit(1);
	}
	s = s.replace(a, 'Fieldset of Radix radio items with labels (and an optional muted `description` per option) bound to one string value');
	fs.writeFileSync(file, s);
}
console.log('ok');
