import { devError } from './devMode.js';

declare const process: { env: { NODE_ENV?: string } };

// What a generated bound entry (a field that carries `bind`) tells the author about a mistake it can see at run time.
// Development and test builds only (an authoring mistake: the fix is in the YAML), once per component type and problem, so a
// field edited at every keystroke does not flood the console. The call stays in the generated code; the messages live here,
// after the devError guard, so a production build drops them.

export type BoundEntryProblem =
	// No `bind` (and no `urlParam` alternative) outside a Form and a table row: nothing stores the value.
	| 'unbound'
	// The field was edited but the node has no `bind`: the edit is lost.
	| 'edit-lost'
	// `bind` is set but nothing in scope can write it (no Form, no table row, no `$setVar` on ctx).
	| 'no-writer'
	// Both `bind` and its `alternative` (`urlParam`) are written: the component keeps the alternative and ignores `bind`.
	| 'both';

const reported = new Set<string>();

/** Test hook: forget what was already reported. */
export function resetBoundEntryReports(): void {
	reported.clear();
}

/**
 * Reports a bound-entry mistake once per component type and problem.
 * `alternative` names a prop that makes `bind` optional on that component (`urlParam` on SearchBar), for the message.
 */
export function reportBoundEntry(component: string, problem: BoundEntryProblem, alternative?: string, bind?: string): void {
	// The exact expression bundlers replace (see devMode.ts): a production build drops everything below it.
	if (process.env.NODE_ENV === 'production') {
		return;
	}
	const key = `${component}:${problem}`;
	if (reported.has(key)) {
		return;
	}
	reported.add(key);
	const or = alternative ? ` (or "${alternative}")` : '';
	if (problem === 'unbound') {
		devError(`[${component}] has no "bind"${or} and sits outside a Form and a table row: nothing stores its value, so an edit is lost. Add a bind key (bind: <variable name>) to the node.`);
	} else if (problem === 'edit-lost') {
		devError(`[${component}] changed but the node has no "bind": the edit is lost. Add a bind key (bind: <name>) to the node.`);
	} else if (problem === 'both') {
		devError(`[${component}] has both "bind" ("${bind}") and "${alternative}": "${alternative}" wins and "bind" is ignored. Keep one of them.`);
	} else {
		devError(`[${component}] bind "${bind}" cannot be written: no Form, no table row and no page variable writer ($setVar) is in scope, so the edit is dropped. Render it inside a Form or a table, or in a page run by GenericPageRunner.`);
	}
}
