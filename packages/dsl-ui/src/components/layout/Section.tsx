import React, { useId } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { fillClasses, joinClasses } from '@dsl-ui/utils/fillClasses.js';

import { ButtonContext, useProvideButtonContext } from '../controls/buttonContext.js';
import { resolveIconProp } from '../display/iconByName.js';
import type { IconComponent, IconName } from '../display/iconByName.js';

export interface SectionProps {
	/**
	 * Anchor id of the section, so a page can link to it (`#rules`). Kept on an untitled section too.
	 */
	id?: string;
	title?: string;
	/**
	 * The heading level of the title: `2` (default, an h2) or `3` (an h3, for a section inside another one). The look is the same; only the
	 * outline for assistive technology changes. The section stays a region named by its title at both levels. Any other value is reported
	 * and the title stays a level 2.
	 * @default 2
	 */
	level?: 2 | 3;
	/**
	 * One quiet muted line under the title (what the section is for). Read as the description of the heading. Needs `title`.
	 */
	hint?: string;
	/** Drawn before the title, decorative: a Lucide component, or an icon name when written in YAML. Needs `title`. @iconProp */
	icon?: IconComponent | IconName;
	/** A quiet count next to the title (`3`, `12+`); read by a screen reader as "Rules, 3". `0` is shown. Needs `title`. */
	count?: number | string;
	// ButtonAction carries tag:action in addition to tag:button (same pair as PageHeader.headerActions): both must be allowed here.
	/**
	 * Action controls shown at the end of the title row (an "Add" button), at the size of CardActions. Needs `title`.
	 * @slot tag:button, tag:action
	 */
	actions?: React.ReactNode;
	/**
	 * Takes the height its parent gives it (a dashboard tile) instead of the height of its content; children that also
	 * `fill` share the room left under the title. The parent needs a definite height.
	 * @default false
	 */
	fill?: boolean;
	/**
	 * Draws the section as a surface: a border, rounded corners, the surface background and padding, with the title row inside. For a page that
	 * lists a few sections as blocks; use a Card instead when the block has its own header, footer or is clickable.
	 * @default false
	 */
	boxed?: boolean;
	/** @slot tag:atomic, tag:composite, tag:disposition */
	children: React.ReactNode;
}

/**
 * @registryCategory disposition
 * @registryTags content
 */
export function Section({ id, title, level = 2, hint, icon, count, actions, fill: fillProp = false, boxed: boxedProp = false, children }: SectionProps) {
	// Only the boolean true switches it on: a YAML string like "yes" must not half-apply the look.
	const boxed = boxedProp === true;
	const titleId = useId();
	// Only the boolean true switches it on: a YAML string like "yes" must not half-apply the layout.
	const fill = fillProp === true;
	const Icon = title ? resolveIconProp(icon, 'Section') : undefined;
	// Only the two heading levels the outline allows: anything else is reported and the title stays an h2.
	if (level !== undefined && level !== null && level !== 2 && level !== 3) {
		reportAuthoringMistake(`[Section] unknown level "${String(level)}": using "2" instead. Allowed values: 2, 3.`);
	}
	const Heading = level === 3 ? 'h3' : 'h2';
	if (hint !== undefined && hint !== null && hint !== '' && typeof hint !== 'string') {
		reportAuthoringMistake(`[Section] hint expects a text but received ${Array.isArray(hint) ? 'a list' : typeof hint}: it is not shown.`);
	}
	const hasHint = typeof hint === 'string' && hint !== '';
	const hintId = useId();
	const hasCount = count !== undefined && count !== null && count !== '';
	if (!title) {
		const ignored = [icon && 'icon', hasCount && 'count', actions && 'actions', hasHint && 'hint'].filter((x): x is string => Boolean(x));
		for (const prop of ignored) {
			reportAuthoringMistake(`[Section] ${prop} needs a title: it is not shown.`);
		}
	}
	const heading = title ? (
		// The name is written out ("Rules, 3"): concatenating the count as a child reads "Rules 3" or varies by screen reader.
		<Heading id={titleId} aria-label={hasCount ? `${title}, ${count}` : undefined} aria-describedby={hasHint ? hintId : undefined} className="text-base font-medium text-content">
			{title}
			{hasCount && (
				<span aria-hidden="true" className="ml-2 text-sm font-normal text-muted">{count}</span>
			)}
		</Heading>
	) : null;
	// The hint sits under the title, in one block with it, so an icon and the actions stay on the title row.
	const titleBlock = heading && hasHint ? (
		<div className="min-w-0">
			{heading}
			<p id={hintId} className="text-sm text-muted">{hint}</p>
		</div>
	) : heading;
	return (
		// A titled section is a named region for assistive technology; an untitled one stays a plain group.
		<section id={id} className={joinClasses('space-y-6', boxed && 'rounded-lg border border-border bg-surface p-4', fill && 'flex flex-col', fillClasses(fill))} aria-labelledby={title ? titleId : undefined}>
			{titleBlock && (Icon || actions ? (
				<div className={hasHint ? 'flex items-start gap-2' : 'flex items-center gap-2'}>
					{Icon && <Icon className={hasHint ? 'mt-1 h-4 w-4 shrink-0 text-muted' : 'h-4 w-4 shrink-0 text-muted'} aria-hidden="true" />}
					{titleBlock}
					{actions && <ActionsScale><div className="ml-auto flex items-center gap-2">{actions}</div></ActionsScale>}
				</div>
			) : titleBlock)}
			{children}
		</section>
	);
}

// The buttons of the actions slot share one scale, the one of CardActions.
function ActionsScale({ children }: { children: React.ReactNode }) {
	const ctx = useProvideButtonContext({ size: 'sm', lockSize: true, owner: 'Section' });
	return <ButtonContext.Provider value={ctx}>{children}</ButtonContext.Provider>;
}
