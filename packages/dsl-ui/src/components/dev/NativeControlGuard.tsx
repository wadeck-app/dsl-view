import { useEffect } from 'react';

import { compositeOver, contrastRatio, parseCssColor, type Rgba } from '@dsl-ui/utils/colors/contrast.js';

export interface NativeControlGuardProps {
	/** Off by default: a host passes its own development flag, so a production bundle does no scanning. */
	enabled?: boolean;
	/** WCAG AA for normal text. @default 4.5 */
	minRatio?: number;
}

const CONTROLS = 'button, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea';
const SCAN_DELAY_MS = 200;
const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

type ControlState = 'ok' | 'low' | 'unreadable';

const FIX: Record<string, string> = {
	BUTTON: 'Use ButtonAction (a text button) or IconButton (an icon only)',
	INPUT: 'Use FieldText (or the Field* component of the value: FieldSelect, FieldNumber, FieldTextarea...)',
	SELECT: 'Use FieldSelect',
	TEXTAREA: 'Use FieldTextarea',
};

/** The colour behind `element`: the translucent backgrounds of its ancestors composited down to the first opaque one (white when none is). */
function backgroundBehind(element: Element): Rgba | null {
	const layers: Rgba[] = [];
	for (let node: Element | null = element; node !== null; node = node.parentElement) {
		const css = getComputedStyle(node).backgroundColor;
		if (css === '') {
			continue;
		}
		const color = parseCssColor(css);
		if (color === null) {
			return null;
		}
		if (color.a > 0) {
			layers.push(color);
		}
		if (color.a >= 1) {
			break;
		}
	}
	return layers.reduceRight<Rgba>((below, layer) => compositeOver(layer, below), WHITE);
}

function describeControl(element: Element): string {
	const text = (element.textContent ?? '').trim().slice(0, 30);
	const label = element.getAttribute('aria-label') ?? element.getAttribute('placeholder') ?? '';
	const name = text || label;
	const classes = typeof element.className === 'string' && element.className !== '' ? ` class="${element.className.slice(0, 60)}"` : '';
	return `<${element.tagName.toLowerCase()}${name ? ` "${name}"` : ''}${classes}>`;
}

// The colour as measured, as plain rgb(): a warning that does not reproduce (a control caught while it changes) still says what was read.
const rgbText = (colour: Rgba): string => `rgb(${Math.round(colour.r)}, ${Math.round(colour.g)}, ${Math.round(colour.b)})`;

/** True while a transition or animation runs on the element or on an ancestor whose background it may be reading (needs the Web Animations API: absent, nothing is deferred). */
function isAnimating(element: Element): boolean {
	for (let node: Element | null = element; node !== null; node = node.parentElement) {
		if (typeof node.getAnimations === 'function' && node.getAnimations().some(animation => animation.playState === 'running')) {
			return true;
		}
	}
	return false;
}

/**
 * Development guard against a native control a host styled by hand: it scans the page for `button`, `input`, `select` and
 * `textarea` whose text colour against the colour behind it is under `minRatio` (the dark-theme button that only set a border
 * and a hover fill), and logs one warning per control that names the fix. It runs again after the page changes and when the
 * theme class changes, and warns again only when a control becomes unreadable. Controls that are not enabled are exempt, as in WCAG.
 *
 * It logs with `console.warn` whatever `NODE_ENV` is (a dev server may serve a production bundle): the host decides with `enabled`.
 *
 * @example
 * <NativeControlGuard enabled={import.meta.env.DEV} />
 */
export function NativeControlGuard({ enabled = false, minRatio = 4.5 }: NativeControlGuardProps) {
	useEffect(() => {
		if (!enabled) {
			return undefined;
		}
		const states = new WeakMap<Element, ControlState>();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const schedule = (): void => {
			clearTimeout(timer);
			timer = setTimeout(scan, SCAN_DELAY_MS);
		};

		function check(element: Element): void {
			if (element.matches(':disabled')) {
				states.set(element, 'ok');
				return;
			}
			const style = getComputedStyle(element);
			if (style.display === 'none' || style.visibility === 'hidden') {
				return;
			}
			// A colour read in the middle of a transition (a state change, a dialog fading in) is neither the old nor the new colour: look again once it is over.
			if (isAnimating(element)) {
				schedule();
				return;
			}
			const foreground = parseCssColor(style.color);
			const background = backgroundBehind(element);
			if (foreground === null || background === null) {
				if (states.get(element) !== 'unreadable') {
					states.set(element, 'unreadable');
					const variant = element.getAttribute('data-dsl-button');
					const advice =
						variant === null
							? 'Use a dsl-ui component, which sets both.'
							: `This is the ${variant} variant of a dsl-ui Button, not a hand-made control: report the colour notation to dsl-ui (the guard reads rgb(), rgba(), color(srgb ...), color(srgb-linear ...) and oklch()).`;
					console.warn(`[NativeControlGuard] ${describeControl(element)}: could not read its colours (text "${style.color}"), so its contrast is not checked. ${advice}`);
				}
				return;
			}
			const opaqueForeground = foreground.a < 1 ? compositeOver(foreground, background) : foreground;
			const ratio = contrastRatio(opaqueForeground, background);
			if (ratio >= minRatio) {
				states.set(element, 'ok');
				return;
			}
			if (states.get(element) !== 'low') {
				states.set(element, 'low');
				const variant = element.getAttribute('data-dsl-button');
				const advice =
					variant === null
						? `its text colour or its background is not set for this theme. ${FIX[element.tagName] ?? 'Use the dsl-ui component'}.`
						: `this is the ${variant} variant of a dsl-ui Button, not a hand-made control: its fill or its ink token is under the minimum in this theme (the accent fill is --color-primary-solid, its ink --color-primary-ink; set both together, accentVariables does).`;
				console.warn(`[NativeControlGuard] ${describeControl(element)} has a contrast of ${ratio.toFixed(2)}:1 (minimum ${minRatio}:1, text ${rgbText(opaqueForeground)} on ${rgbText(background)}): ${advice}`);
			}
		}

		function scan(): void {
			document.querySelectorAll(CONTROLS).forEach(check);
		}

		scan();
		const observer = new MutationObserver(schedule);
		observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'disabled'] });
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
		return () => {
			observer.disconnect();
			clearTimeout(timer);
		};
	}, [enabled, minRatio]);

	return null;
}
