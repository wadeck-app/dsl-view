// @experiment ab-variant 2026-12-21 stylesheet of the throwaway scrollbar lab, deleted once the user picks a variant

interface VariantLook {
	id: string;
	/** Width of the vertical bar, height of the horizontal one (px). */
	size: number;
	/** Transparent border around the thumb: the visible thumb is size - 2 * border (px). Ignored when `lineOnly`. */
	border: number;
	/** The track is painted (muted-bg) with this radius; otherwise it is transparent. */
	track: string | null;
	/** The thumb only exists while a condition holds (selector suffix on the container), else always. */
	shownWhen: string | null;
	thumb: string;
	thumbHover: string;
	/** Only a thin line: the visible part is 2px, the rest of the bar is a transparent hit area. */
	lineOnly?: boolean;
	/** Firefox standard width. */
	ffWidth: 'thin' | 'auto';
}

const THUMB = 'color-mix(in srgb, var(--color-content) 42%, transparent)';
const THUMB_STRONG = 'color-mix(in srgb, var(--color-content) 68%, transparent)';

// @formatter:off
const LOOKS: VariantLook[] = [
	{ id: '1', size: 8,  border: 2, track: null,    shownWhen: '[data-sblab-active]', thumb: THUMB, thumbHover: THUMB_STRONG, ffWidth: 'thin' },
	{ id: '2', size: 14, border: 3, track: '999px', shownWhen: null,                  thumb: THUMB, thumbHover: THUMB_STRONG, ffWidth: 'thin' },
	{ id: '3', size: 8,  border: 2, track: null,    shownWhen: ':hover',              thumb: THUMB, thumbHover: THUMB_STRONG, ffWidth: 'thin' },
	{ id: '4', size: 20, border: 5, track: '10px',  shownWhen: null,                  thumb: 'var(--color-primary)', thumbHover: 'var(--color-primary-solid-hover)', ffWidth: 'auto' },
	{ id: '5', size: 6,  border: 0, track: null,    shownWhen: null,                  thumb: THUMB, thumbHover: THUMB_STRONG, lineOnly: true, ffWidth: 'thin' },
];
// @formatter:on

// What every variant shares: no arrow buttons, the track stops one radius short of the container corners, a rounded thumb drawn inside a transparent border.
const SHARED = [
	'.sblab::-webkit-scrollbar-button{display:none}',
	'.sblab::-webkit-scrollbar-corner{background:transparent}',
	'.sblab::-webkit-scrollbar-track:vertical{margin-block:var(--sblab-inset)}',
	'.sblab::-webkit-scrollbar-track:horizontal{margin-inline:var(--sblab-inset)}',
	'.sblab::-webkit-scrollbar-thumb{background-color:var(--sblab-thumb);border:0 solid transparent;border-radius:999px;background-clip:padding-box}',
	'.sblab::-webkit-scrollbar-thumb:hover{background-color:var(--sblab-thumb-hover)}',
].join('\n');

function webkitRules(look: VariantLook): string {
	const root = `.sblab--${look.id}`;
	const lines = [
		`${root}{--sblab-thumb:${look.thumb};--sblab-thumb-hover:${look.thumbHover}}`,
		`${root}::-webkit-scrollbar{width:${look.size}px;height:${look.size}px}`,
		`${root}::-webkit-scrollbar-track{background:${look.track === null ? 'transparent' : `var(--color-muted-bg);border-radius:${look.track}`}}`,
		look.lineOnly
			? `${root}::-webkit-scrollbar-thumb:vertical{border-left-width:${look.size - 2}px}${root}::-webkit-scrollbar-thumb:horizontal{border-top-width:${look.size - 2}px}`
			: `${root}::-webkit-scrollbar-thumb{border-width:${look.border}px}`,
	];
	if (look.shownWhen !== null) {
		lines.push(`${root}::-webkit-scrollbar-thumb{background-color:transparent;transition:background-color .35s ease}${root}${look.shownWhen}::-webkit-scrollbar-thumb{background-color:var(--sblab-thumb)}`);
	}
	return lines.join('\n');
}

// Firefox (and any engine without ::-webkit-scrollbar): only the standard properties exist, the track cannot be inset there.
function standardRules(look: VariantLook): string {
	const root = `.sblab--${look.id}`;
	const track = look.track === null ? 'transparent' : 'var(--color-muted-bg)';
	if (look.shownWhen === null) {
		return `${root}{scrollbar-width:${look.ffWidth};scrollbar-color:${look.thumb} ${track}}`;
	}
	return `${root}{scrollbar-width:${look.ffWidth};scrollbar-color:transparent transparent}${root}${look.shownWhen}{scrollbar-color:${look.thumb} transparent}`;
}

const LAYOUT = `
.sblab{--sblab-inset:.75rem}
.sblab-lab{padding-bottom:10rem;color:var(--color-content)}
.sblab-lab h2,.sblab-lab h3{margin:0 0 .5rem;font-weight:600}
.sblab-lab p{margin:.25rem 0 .75rem;color:var(--color-muted)}
.sblab-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(20rem,1fr));gap:1rem;align-items:start}
.sblab.sblab-pop.sblab-pop{max-height:min(30rem,calc(100vh - 12rem)) !important}
.sblab-grid>*,.sblab-card{min-width:0}
.sblab-card{border:1px solid var(--color-border);border-radius:.75rem;background:var(--color-surface);padding:1rem}
.sblab-pane{border:1px solid var(--color-border);border-radius:.5rem;background:var(--color-surface)}
.sblab-row{padding:.5rem .75rem;border-bottom:1px solid var(--color-border)}
.sblab-wide{display:flex;gap:.75rem;width:max-content;padding:.75rem}
.sblab-chip{border:1px solid var(--color-border);border-radius:.5rem;background:var(--color-muted-bg);padding:.5rem 1rem;white-space:nowrap}
.sblab-anchor{border:1px solid var(--color-border);border-radius:.5rem;background:var(--color-surface);color:var(--color-content);padding:.5rem 1rem;font:inherit}
.sblab-dock{position:fixed;left:50%;bottom:1.25rem;transform:translateX(-50%);z-index:9999;zoom:1.3;text-align:center;border:1px solid var(--color-border);border-radius:1rem;background:var(--color-surface);color:var(--color-content);padding:.75rem 1rem;box-shadow:0 12px 32px color-mix(in srgb, var(--color-content) 28%, transparent)}
.sblab-dock p{margin:.4rem 0 0;font-size:.8rem;color:var(--color-muted)}
`;

export const SCROLLBAR_LAB_CSS: string = [
	LAYOUT,
	SHARED,
	...LOOKS.map(webkitRules),
	'@supports not selector(::-webkit-scrollbar){',
	...LOOKS.map(standardRules),
	'}',
].join('\n');
