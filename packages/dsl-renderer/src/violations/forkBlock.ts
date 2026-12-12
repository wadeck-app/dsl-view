/**
 * The `@fork` block: what a hand-written component outside the business layer must say about itself. It is the justification an agent owes before
 * writing a component dsl-ui might already offer, and the backlog of the dsl-ui owner (every fork is a candidate for upstream).
 *
 * A file under `src/dsl-forks/` (or a `forks/` folder, still accepted) starts with:
 *
 *   /**
 *    * @fork
 *    * @upstream KeyValueList
 *    * @lacks a two-column list of label and value with a mono option; Table does not do it
 *    * @considered Table, Text
 *    *\/
 *
 * `@upstream` is the generic name the component would get in dsl-ui (it must not exist there yet), or `none` for a domain-specific visual.
 * `@lacks` says what no dsl-ui component does (a sentence). `@considered` lists the dsl-ui components looked at, separated by commas (each must exist).
 */

export interface ForkBlock {
	line: number;
	upstream: string | undefined;
	lacks: string | undefined;
	considered: string[];
}

const DOC_BLOCK = /\/\*\*[\s\S]*?\*\//g;
const FORK_TAG = /^[ \t]*\*?[ \t]*@fork\b/m;

// A doc line without its decoration: ` * @lacks text` becomes `@lacks text`.
const undecorate = (line: string) => line.replace(/^[ \t]*(?:\/\*\*|\*\/|\*)?[ \t]?/, '').replace(/\*\/[ \t]*$/, '').trimEnd();

export function parseForkBlock(source: string): ForkBlock | undefined {
	for (const match of source.matchAll(DOC_BLOCK)) {
		const block = match[0];
		if (!FORK_TAG.test(block)) {
			continue;
		}
		const line = source.slice(0, match.index).split('\n').length;
		const tags = new Map<string, string>();
		let current: string | undefined;
		for (const raw of block.split('\n')) {
			const text = undecorate(raw);
			const tag = /^@(\w+)\s*(.*)$/.exec(text);
			if (tag !== null) {
				current = tag[1]!;
				tags.set(current, tag[2]!.trim());
			} else if (current !== undefined && text !== '') {
				// A tag's text may continue on the next lines.
				tags.set(current, `${tags.get(current)} ${text.trim()}`.trim());
			}
		}
		const considered = (tags.get('considered') ?? '')
			.split(/[,\s]+/)
			.map((name) => name.trim())
			.filter((name) => name !== '');
		return { line, upstream: tags.get('upstream') || undefined, lacks: tags.get('lacks') || undefined, considered };
	}
	return undefined;
}
