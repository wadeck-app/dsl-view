import { ts } from 'ts-morph';

/**
 * Throwaway code is allowed for a quick experiment only, and the exception is dated. An experiment is declared in a comment (line or block):
 *
 *   // @experiment probe 2026-12-20 log the poll ticks to see why the table flickers
 *
 * The date is the START day (UTC). The experiment expires at the END of the day that is `EXPERIMENT_KINDS[kind].days` days after the start day (the date has no time, so a declaration never gets less than the full duration), so a `probe`
 * started on 2026-12-20 is over at 2026-12-22T00:00:00Z. Comments are read from the syntax tree (never matched as text), so a string that says "hack" is not one.
 */

/** The kinds of experiment and how long each one lives. Docs and tests read this table. */
export const EXPERIMENT_KINDS = {
	// Debug logging or instrumentation.
	probe: { days: 1, meaning: 'debug logging or instrumentation' },
	// Learn whether an approach works.
	spike: { days: 2, meaning: 'learn whether an approach works' },
	// Compat code while consumers move to a new API or CLI version.
	migration: { days: 7, meaning: 'compat code while consumers move to a new API or CLI version' },
	// UI variants the user compares.
	'ab-variant': { days: 7, meaning: 'UI variants the user compares' },
} as const;

export type ExperimentKind = keyof typeof EXPERIMENT_KINDS;

export const EXPERIMENT_MIN_REASON_CHARS = 20;

const DAY_MS = 24 * 60 * 60 * 1000;
const UNDECLARED_WORDS = /\b(?:workaround|work around|hack|for now|temporar(?:y|ily)|quick fix)\b/i;
const MARKER = /@experiment\b(.*)$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type ExperimentFindingKind = 'malformed' | 'active' | 'expired' | 'undeclared';

export interface ExperimentFinding {
	kind: ExperimentFindingKind;
	line: number;
	// Set for active and expired findings.
	experiment?: ExperimentKind;
	reason?: string;
	// ISO instant the experiment expires at (active and expired).
	expiresAt?: string;
	// Why a marker is malformed.
	problem?: string;
}

const parse = (file: string, source: string): ts.SourceFile => ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

interface Comment {
	pos: number;
	end: number;
	text: string;
	block: boolean;
}

// Every comment of the file, found around the tokens of the syntax tree (a comment-looking text of a string, a template or JSX text is not a trivia, so it is never read).
function collectComments(sourceFile: ts.SourceFile): Comment[] {
	const text = sourceFile.text;
	const seen = new Map<number, Comment>();
	// The text of a JSX element is not trivia: a `//` there, found by the scan that follows the token before it, is not a comment.
	const jsxText: Array<[number, number]> = [];
	const add = (ranges: ts.CommentRange[] | undefined): void => {
		for (const range of ranges ?? []) {
			if (!seen.has(range.pos) && !jsxText.some(([from, to]) => range.pos >= from && range.pos < to)) {
				const block = range.kind === ts.SyntaxKind.MultiLineCommentTrivia;
				seen.set(range.pos, { pos: range.pos, end: range.end, text: text.slice(range.pos, range.end), block });
			}
		}
	};
	const findJsxText = (node: ts.Node): void => {
		if (node.kind === ts.SyntaxKind.JsxText) {
			jsxText.push([node.pos, node.end]);
		}
		ts.forEachChild(node, findJsxText);
	};
	findJsxText(sourceFile);
	const visit = (node: ts.Node): void => {
		if (node.kind !== ts.SyntaxKind.JsxText) {
			if (node.pos >= 0 && node.getFullWidth() >= 0) {
				add(ts.getLeadingCommentRanges(text, node.pos));
				add(ts.getTrailingCommentRanges(text, node.end));
			}
			for (const child of node.getChildren(sourceFile)) {
				visit(child);
			}
		}
	};
	visit(sourceFile);
	return [...seen.values()].sort((a, b) => a.pos - b.pos);
}

// The text lines of a comment with their line number: `//` and `/* */` markers and the leading `*` of a block line removed.
function commentLines(sourceFile: ts.SourceFile, comment: Comment): Array<{ line: number; text: string }> {
	const firstLine = sourceFile.getLineAndCharacterOfPosition(comment.pos).line + 1;
	const raw = comment.block ? comment.text.slice(2, comment.text.endsWith('*/') ? -2 : undefined) : comment.text.slice(2);
	return raw.split(/\r?\n/).map((line, index) => ({ line: firstLine + index, text: comment.block ? line.replace(/^\s*\*+/, '') : line }));
}

export const experimentExpiresAt = (kind: ExperimentKind, start: string): number => Date.parse(`${start}T00:00:00Z`) + (EXPERIMENT_KINDS[kind].days + 1) * DAY_MS;

function readMarker(body: string, now: number): Omit<ExperimentFinding, 'line'> {
	const parts = body.trim().match(/^(\S+)(?:\s+(\S+))?(?:\s+([\s\S]*))?$/);
	const kinds = Object.keys(EXPERIMENT_KINDS).join(', ');
	const kind = parts?.[1];
	if (kind === undefined || !Object.prototype.hasOwnProperty.call(EXPERIMENT_KINDS, kind)) {
		return { kind: 'malformed', problem: `unknown kind ${kind === undefined ? '(none)' : `"${kind}"`}, expected one of ${kinds}` };
	}
	const experiment = kind as ExperimentKind;
	const date = parts?.[2];
	const match = date === undefined ? null : DATE.exec(date);
	const start = match === null || date === undefined ? Number.NaN : Date.parse(`${date}T00:00:00Z`);
	// Date.parse accepts 2026-02-31 in some engines by rolling over: check the round trip.
	if (match === null || date === undefined || Number.isNaN(start) || new Date(start).toISOString().slice(0, 10) !== date) {
		return { kind: 'malformed', problem: `the start date ${date === undefined ? '(none)' : `"${date}"`} is not a real YYYY-MM-DD date` };
	}
	if (start > now) {
		return { kind: 'malformed', problem: `the start date ${date} is in the future (the date is the day the experiment starts, UTC)` };
	}
	const reason = (parts?.[3] ?? '').trim();
	if (reason.length < EXPERIMENT_MIN_REASON_CHARS) {
		return { kind: 'malformed', problem: `the reason is ${reason.length} characters, at least ${EXPERIMENT_MIN_REASON_CHARS} are expected (what is tried and what ends it)` };
	}
	const expires = experimentExpiresAt(experiment, date);
	return { kind: expires > now ? 'active' : 'expired', experiment, reason, expiresAt: new Date(expires).toISOString().replace('.000Z', 'Z') };
}

export function findExperimentFindings(file: string, source: string, now: number): ExperimentFinding[] {
	const sourceFile = parse(file, source);
	const findings: ExperimentFinding[] = [];
	for (const comment of collectComments(sourceFile)) {
		const lines = commentLines(sourceFile, comment);
		const markers = lines.flatMap((entry) => {
			const found = MARKER.exec(entry.text);
			return found === null ? [] : [{ line: entry.line, body: found[1]! }];
		});
		for (const marker of markers) {
			findings.push({ ...readMarker(marker.body, now), line: marker.line });
		}
		// A marker (even a malformed one, which has its own finding) declares the comment; only a comment with none is an undeclared workaround.
		if (markers.length === 0) {
			const hit = lines.find((entry) => UNDECLARED_WORDS.test(entry.text));
			if (hit !== undefined) {
				findings.push({ kind: 'undeclared', line: hit.line });
			}
		}
	}
	return findings;
}
