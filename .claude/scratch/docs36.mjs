import fs from 'node:fs';

const root = 'C:/Workspace_Tooling/dsl-view/.claude/';

{
	const file = root + 'docs/dsl-renderer-consumer-reference.md';
	let s = fs.readFileSync(file, 'utf8');
	const marker = '| next |';
	const i = s.indexOf(marker);
	if (i < 0) {
		console.error('marker missing');
		process.exit(1);
	}
	const row =
		'| next | `ActionBar.items` and `Dialog.actions` accept only buttons bound to something (tag `action-bar-item`: `ActionButton`, `DialogButton`, `ButtonLink`, `ButtonCancel`, `RefreshButton`, `IconButton`); a plain `ButtonAction` there is `slot-tag-mismatch` (error, or warning with `placement: warning` while a module migrates). Replace it by `ActionButton` (runs a `$actions` entry) or `DialogButton`. Counted before shipping on the views of app-core, queue, machine, project, orchestrator, flow, agent-manager and task: 0 affected. React code (`<DialogFooter>`, `<Dialog actions={...}>` written in TSX) is not checked. |\n';
	s = s.slice(0, i) + row + s.slice(i);
	fs.writeFileSync(file, s);
}

{
	const file = root + 'docs/inventory.md';
	let s = fs.readFileSync(file, 'utf8');
	const lines = s.split('\n');
	let changed = 0;
	for (let n = 0; n < lines.length; n++) {
		if (lines[n].startsWith('| `ActionBar` |') && !lines[n].includes('action-bar-item')) {
			lines[n] = lines[n].replace(/\|\s*$/, ' Its `items` take only action-bound buttons (tag `action-bar-item`, never a plain `ButtonAction`). |');
			changed++;
		}
		if (lines[n].startsWith('| `Dialog` |') && !lines[n].includes('action-bar-item')) {
			lines[n] = lines[n].replace(/\|\s*$/, ' `actions` take only action-bound buttons (`DialogButton`, `ActionButton`, `ButtonCancel`...), not a plain `ButtonAction`. |');
			changed++;
		}
	}
	if (changed !== 2) {
		console.error('inventory rows not found: ' + changed);
		process.exit(1);
	}
	fs.writeFileSync(file, lines.join('\n'));
}

{
	const file = root + 'session/decisions.md';
	let s = fs.readFileSync(file, 'utf8');
	s +=
		'## D14 ActionBar / Dialog.actions take action-bar-item only (2026-11-29)\n' +
		'Decision: new tag `action-bar-item` on ActionButton, DialogButton, ButtonLink, ButtonCancel, RefreshButton, IconButton; `ActionBar.items` and `Dialog.actions` allow only it. Shipped after counting the views of app-core, queue, machine, project, orch, flow, agent-manager and task: 0 plain ButtonAction in those slots (factory-test not asked). Severity follows the existing `placement` option (error by default, warning for a module being migrated). Options: keep `tag:button` (no gain), warning-only tier (extra mechanism, 0 usage anyway), tag + slot (chosen). Reverse: set both slots back to `tag:button`, drop the tag. React TSX use is not checked.\n';
	fs.writeFileSync(file, s);
}
console.log('ok');
