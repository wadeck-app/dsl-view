import fs from 'node:fs';

const root = 'C:/Workspace_Tooling/dsl-view/.claude/';

// guiding principles: the convention for components whose state a scenario must be able to set
{
	const file = root + 'guiding-principles.md';
	let s = fs.readFileSync(file, 'utf8');
	s +=
		'\n## State a host must be able to set\n\n' +
		'A component that keeps state a user can reach (open, selected step, expanded row, current tab) takes it as a prop, controlled (`open` + `onOpenChange`) and, when it has a sensible start, `defaultOpen`-style. A host that shows scenarios (a page opened with a dialog already open) and a screenshot test then set it without clicking. A component with state that only its own clicks can reach cannot be shown in a scenario: treat it as a defect. In a YAML page the state is a `$vars` key or an action `resultKey`; `GenericPageRunner` `scenarioState` seeds both.\n';
	fs.writeFileSync(file, s);
}

// consumer reference: the prop, next to the rows of behaviour changes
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
		'| next | `GenericPageRunner` `scenarioState` opens a page in a chosen state (a `$vars` key replaces the variable\'s start value; any other name is seeded as an action result, what `visible: $dialog` reads). For a host that shows dev-only scenarios; production does not pass it. Components expose their state as props (`open` + `onOpenChange`, `defaultOpen`): `Collapsible` does. |\n';
	s = s.slice(0, i) + row + s.slice(i);
	fs.writeFileSync(file, s);
}
console.log('ok');
