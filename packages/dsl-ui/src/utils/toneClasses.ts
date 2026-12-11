// The one list of text tones: Text and Icon (and any later glyph that takes a `tone`) read it, so a tone has one colour everywhere.
export type TextTone = 'default' | 'muted' | 'danger' | 'success' | 'warning' | 'info';

// Full class names: Tailwind reads the source text.
export const TEXT_TONE_CLASSES: Record<TextTone, string> = {
	default: 'text-content',
	muted: 'text-muted',
	danger: 'text-danger',
	success: 'text-success',
	// The text token of the warning accent (amber on the surface fails AA in light): 4.5:1 on the surface in both themes, pinned in theme.test.ts.
	warning: 'text-warning-text',
	// The text token of the info accent: 4.5:1 on the surface in both themes, pinned in theme.test.ts.
	info: 'text-info-text',
};
