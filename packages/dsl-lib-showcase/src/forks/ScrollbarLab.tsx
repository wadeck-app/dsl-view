/**
 * @fork
 * @upstream none
 * @lacks a way to compare five candidate scrollbar looks on the real Popover and ScrollArea; dsl-ui has no scrollbar styling to choose from yet
 * @considered Popover, ScrollArea, SegmentedControl
 */
// @experiment ab-variant 2026-12-21 throwaway lab where the user compares five custom scrollbars on the real dsl-ui Popover and ScrollArea, deleted once one is picked
import { ButtonAction, Popover, ScrollArea, SegmentedControl } from '@wadeck-app/dsl-ui';
import { useEffect, useState } from 'react';

import { SCROLLBAR_VARIANTS, readVariant, variantClass, wrapperAttributes, writeVariant } from '../scrollbarLab.ts';
import type { ScrollbarVariantId } from '../scrollbarLab.ts';

const IDLE_MS = 1000;
const ROWS = Array.from({ length: 40 }, (_, i) => `Row ${i + 1} of a long list`);
const CHIPS = Array.from({ length: 16 }, (_, i) => `Wide item ${i + 1}`);

// Variant 1 shows its thumb only for a moment after a scroll or a pointer move: the browser has no "idle" state, so the marker is set here. Native scrolling is untouched.
function useIdleMarker(enabled: boolean): void {
	useEffect(() => {
		if (!enabled) {
			return;
		}
		const timers = new Map<Element, number>();
		const mark = (event: Event): void => {
			let node = event.target instanceof Element ? event.target : null;
			while (node !== null) {
				if (node.classList.contains('sblab')) {
					const scroller = node;
					scroller.setAttribute('data-sblab-active', '');
					window.clearTimeout(timers.get(scroller));
					timers.set(scroller, window.setTimeout(() => {
						scroller.removeAttribute('data-sblab-active');
						timers.delete(scroller);
					}, IDLE_MS));
				}
				node = node.parentElement;
			}
		};
		document.addEventListener('scroll', mark, true);
		document.addEventListener('pointermove', mark, true);
		return () => {
			document.removeEventListener('scroll', mark, true);
			document.removeEventListener('pointermove', mark, true);
			for (const [element, timer] of timers) {
				window.clearTimeout(timer);
				element.removeAttribute('data-sblab-active');
			}
		};
	}, [enabled]);
}

/**
 * Throwaway lab: five scrollbar looks on a real Popover, a ScrollArea, a horizontal ScrollArea and a nested one, with a floating switcher.
 *
 * @registryCategory composite
 * @registryTags lab scrollbar experiment
 */
export function ScrollbarLab(): React.ReactElement {
	const [variant, setVariant] = useState<ScrollbarVariantId>(() => readVariant(typeof localStorage === 'undefined' ? undefined : localStorage));
	useIdleMarker(variant === '1');
	const cls = variantClass(variant);
	const current = SCROLLBAR_VARIANTS.find(v => v.id === variant);
	return (
		<div className="sblab-lab" {...wrapperAttributes(variant)}>
			<h2>Scrollbar lab</h2>
			<p>Pick a variant with the switcher at the bottom of the page: it applies to the popup, the lists and the nested area below. The choice is remembered.</p>
			<div className="sblab-grid">
				<div className="sblab-card">
					<h3>Popover (real, rounded, scrolls itself)</h3>
					<p>The panel is the scroll container: the track must stay clear of its rounded corners.</p>
					<Popover
						open
						onOpenChange={() => undefined}
						trigger={<ButtonAction label="Popup anchor" variant="secondary" />}
						side="bottom"
						align="start"
						width="lg"
						maxHeight="screen"
						ariaLabel="Scrollbar lab popup"
						className={`${cls} sblab-pop`}
					>
						<h3>Popup with 40 rows</h3>
						{ROWS.map(row => <div key={row} className="sblab-row">{row}</div>)}
					</Popover>
					{/* Room for the popup, which opens below its anchor. */}
					<div style={{ minHeight: '36rem' }} />
				</div>
				<div style={{ display: 'grid', gap: '1rem' }}>
					<div className="sblab-card">
						<h3>ScrollArea, vertical</h3>
						<ScrollArea maxHeight="md" className={`sblab-pane ${cls}`} ariaLabel="Vertical list" focusable>
							{ROWS.map(row => <div key={row} className="sblab-row">{row}</div>)}
						</ScrollArea>
					</div>
					<div className="sblab-card">
						<h3>ScrollArea, horizontal</h3>
						<ScrollArea axis="horizontal" className={`sblab-pane ${cls}`} ariaLabel="Wide row" focusable>
							<div className="sblab-wide">{CHIPS.map(chip => <span key={chip} className="sblab-chip">{chip}</span>)}</div>
						</ScrollArea>
					</div>
					<div className="sblab-card">
						<h3>Nested scroll areas</h3>
						<ScrollArea maxHeight="md" className={`sblab-pane ${cls}`} ariaLabel="Outer list" focusable>
							<div className="sblab-row">Outer start</div>
							<div style={{ padding: '.75rem' }}>
								<ScrollArea maxHeight="sm" className={`sblab-pane ${cls}`} ariaLabel="Inner list" focusable>
									{ROWS.slice(0, 20).map(row => <div key={row} className="sblab-row">Inner {row}</div>)}
								</ScrollArea>
							</div>
							{ROWS.slice(0, 20).map(row => <div key={row} className="sblab-row">Outer {row}</div>)}
						</ScrollArea>
					</div>
				</div>
			</div>
			<div className="sblab-dock" data-testid="sblab-dock">
				<SegmentedControl
					ariaLabel="Scrollbar variant"
					size="md"
					value={variant}
					options={SCROLLBAR_VARIANTS.map(v => ({ value: v.id, label: v.label }))}
					onChange={value => {
						const next = SCROLLBAR_VARIANTS.find(v => v.id === value);
						if (next === undefined) {
							throw new Error(`[scrollbar lab] the switcher gave "${value}", not a known variant.`);
						}
						writeVariant(localStorage, next.id);
						setVariant(next.id);
					}}
				/>
				<p>{current?.name}</p>
			</div>
		</div>
	);
}
