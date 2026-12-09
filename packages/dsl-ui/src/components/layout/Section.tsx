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
	/** Drawn before the title, decorative: a Lucide component, or an icon name when written in YAML. Needs `title`. */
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
	/** @slot tag:atomic, tag:composite, tag:disposition */
	children: React.ReactNode;
}

/**
 * @registryCategory disposition
 * @registryTags content
 */
export function Section({ id, title, icon, count, actions, fill: fillProp = false, children }: SectionProps) {
	const titleId = useId();
	// Only the boolean true switches it on: a YAML string like "yes" must not half-apply the layout.
	const fill = fillProp === true;
	const Icon = title ? resolveIconProp(icon, 'Section') : undefined;
	const hasCount = count !== undefined && count !== null && count !== '';
	if (!title) {
		const ignored = [icon && 'icon', hasCount && 'count', actions && 'actions'].filter((x): x is string => Boolean(x));
		for (const prop of ignored) {
			reportAuthoringMistake(`[Section] ${prop} needs a title: it is not shown.`);
		}
	}
	const heading = title ? (
		// The name is written out ("Rules, 3"): concatenating the count as a child reads "Rules 3" or varies by screen reader.
		<h2 id={titleId} aria-label={hasCount ? `${title}, ${count}` : undefined} className="text-base font-medium text-content">
			{title}
			{hasCount && (
				<span aria-hidden="true" className="ml-2 text-sm font-normal text-muted">{count}</span>
			)}
		</h2>
	) : null;
	return (
		// A titled section is a named region for assistive technology; an untitled one stays a plain group.
		<section id={id} className={joinClasses('space-y-6', fill && 'flex flex-col', fillClasses(fill))} aria-labelledby={title ? titleId : undefined}>
			{heading && (Icon || actions ? (
				<div className="flex items-center gap-2">
					{Icon && <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
					{heading}
					{actions && <ActionsScale><div className="ml-auto flex items-center gap-2">{actions}</div></ActionsScale>}
				</div>
			) : heading)}
			{children}
		</section>
	);
}

// The buttons of the actions slot share one scale, the one of CardActions.
function ActionsScale({ children }: { children: React.ReactNode }) {
	const ctx = useProvideButtonContext({ size: 'sm', lockSize: true, owner: 'Section' });
	return <ButtonContext.Provider value={ctx}>{children}</ButtonContext.Provider>;
}
