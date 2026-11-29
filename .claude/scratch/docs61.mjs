import fs from 'node:fs';

{
	const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/dsl-renderer-consumer-reference.md';
	let s = fs.readFileSync(file, 'utf8');
	const marker = '| next |';
	const i = s.indexOf(marker);
	if (i < 0) {
		console.error('marker missing');
		process.exit(1);
	}
	const row =
		'| next | Ink of the accent fill: new token `--color-primary-ink` (white in `theme.css`, both themes), read by the primary `Button`, active `ChipButton`, `Stepper` and `TreeView` selection instead of a fixed white. `useRootAccent` / `AccentScope` derive it from the accent colour (white on a dark fill, black on a light one, switch at relative luminance 0.179), so an amber accent no longer gives white-on-amber at 3.19:1. Needs relative colours (Chrome 119+; the existing accent warning now covers it). Still on `--color-on-solid` and therefore white in light themes with a light accent: Badge `primary`, Avatar, selected options of FieldAsyncSelect/FieldMultiSelect. Every dsl-ui `Button` carries `data-dsl-button="<variant>"`; `NativeControlGuard` uses it to say the token is at fault instead of advising a dsl-ui component. |\n';
	s = s.slice(0, i) + row + s.slice(i);
	fs.writeFileSync(file, s);
}

{
	const file = 'C:/Workspace_Tooling/dsl-view/.claude/session/decisions.md';
	let s = fs.readFileSync(file, 'utf8');
	s +=
		'## D11 ink of the accent fill (2026-11-28)\n' +
		'Decision: new token `--color-primary-ink`, derived by `accentVariables` with CSS relative colours, used by the primary fills (Button, ChipButton active, Stepper, TreeView, AbRow); `--color-on-solid` untouched (shared with success/danger, which an accent does not change). Verified in headless Chrome that the formula gives black on amber/yellow/green/sky and white on blue/red/violet/slate. Options: override `--color-on-solid` from the accent (would recolour danger/success text), compute in JS from a hex only (fails for var() or non-hex accents), relative colours (chosen, Chrome 119+ which the accent already needs through light-dark()). Reverse: restore `text-white` in the five files, drop the token and the accent variable.\n';
	fs.writeFileSync(file, s);
}
console.log('ok');
