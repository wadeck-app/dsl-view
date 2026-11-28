export interface Rgba {
	r: number;
	g: number;
	b: number;
	a: number;
}

const NUMBER = '[-+]?\\d*\\.?\\d+';
const RGB_PATTERN = new RegExp(`^rgba?\\(\\s*(${NUMBER})[\\s,]+(${NUMBER})[\\s,]+(${NUMBER})(?:\\s*[,/]\\s*(${NUMBER})(%?))?\\s*\\)$`);
const SRGB_PATTERN = new RegExp(`^color\\(\\s*srgb\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${NUMBER})(?:\\s*/\\s*(${NUMBER})(%?))?\\s*\\)$`);
const LINEAR_PATTERN = new RegExp(`^color\\(\\s*srgb-linear\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${NUMBER})(?:\\s*/\\s*(${NUMBER})(%?))?\\s*\\)$`);

/** Linear-light channel (0 to 1) to the 0 to 255 sRGB value. */
function toSrgbChannel(linear: number): number {
	const clamped = Math.min(1, Math.max(0, linear));
	const encoded = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055;
	return Math.round(encoded * 255);
}

function alphaOf(raw: string | undefined, percent: string | undefined): number {
	if (raw === undefined) {
		return 1;
	}
	const value = Number(raw);
	return percent === '%' ? value / 100 : value;
}

/** Reads what `getComputedStyle` returns for a colour: `rgb()`, `rgba()` and `color(srgb ...)`. Anything else is `null`: the caller decides how to say so. */
export function parseCssColor(css: string): Rgba | null {
	const text = css.trim();
	const rgb = RGB_PATTERN.exec(text);
	if (rgb) {
		return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: alphaOf(rgb[4], rgb[5]) };
	}
	const srgb = SRGB_PATTERN.exec(text);
	if (srgb) {
		return { r: Math.round(Number(srgb[1]) * 255), g: Math.round(Number(srgb[2]) * 255), b: Math.round(Number(srgb[3]) * 255), a: alphaOf(srgb[4], srgb[5]) };
	}
	// What a browser returns for a relative colour such as the accent ink: `color(srgb-linear r g b)`.
	const linear = LINEAR_PATTERN.exec(text);
	if (linear) {
		return { r: toSrgbChannel(Number(linear[1])), g: toSrgbChannel(Number(linear[2])), b: toSrgbChannel(Number(linear[3])), a: alphaOf(linear[4], linear[5]) };
	}
	return null;
}

/** `top` drawn over the opaque `bottom`. */
export function compositeOver(top: Rgba, bottom: Rgba): Rgba {
	const a = top.a;
	return {
		r: Math.round(top.r * a + bottom.r * (1 - a)),
		g: Math.round(top.g * a + bottom.g * (1 - a)),
		b: Math.round(top.b * a + bottom.b * (1 - a)),
		a: 1,
	};
}

function channel(value: number): number {
	const s = value / 255;
	return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgba): number {
	return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/** WCAG contrast ratio, 1 to 21. Both colours must be opaque (see {@link compositeOver}). */
export function contrastRatio(foreground: Rgba, background: Rgba): number {
	const a = luminance(foreground);
	const b = luminance(background);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
