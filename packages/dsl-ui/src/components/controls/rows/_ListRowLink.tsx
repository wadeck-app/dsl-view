import { AppLink } from '@dsl-ui/components/navigation/AppLink.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { buttonClasses } from '../buttons/_Button.js';
import { CURRENT_CLASS, dataAttributes, ROW_ATTRIBUTE, ROW_CLASS, ROW_OFF_CLASS, SELECTED_CLASS, type RowLink } from './_listRowParts.js';
import type { ListRowProps } from './ListRow.js';

type ListRowLinkProps = Pick<ListRowProps, 'children' | 'selected' | 'current' | 'disabled' | 'disabledReason' | 'autoFocus' | 'ariaLabel' | 'data'> & { link: RowLink; describedBy?: string };

// The row as an anchor, with the look of the button row. An anchor has no `disabled` and no `aria-pressed`: off is a span with aria-disabled
// (no destination, no focus, the reason in its tooltip), and selected and current both say aria-current.
export function ListRowLink({ link, children, selected, current, disabled, disabledReason, autoFocus, ariaLabel, describedBy, data }: ListRowLinkProps) {
	const marks = {
		...dataAttributes(data),
		// What the row owns comes after the caller's data, so a data key cannot take it over.
		...{ [ROW_ATTRIBUTE]: '' },
		'data-autofocus': autoFocus ? '' : undefined,
		'aria-current': selected || current ? ('true' as const) : undefined,
		'aria-label': ariaLabel,
		'aria-describedby': describedBy,
	};
	const look = [selected ? SELECTED_CLASS : '', current ? CURRENT_CLASS : ''];
	if (disabled) {
		const off = (
			<span {...marks} aria-disabled="true" className={buttonClasses('chip', 'none', [ROW_OFF_CLASS, ...look].filter(Boolean).join(' '))}>
				{children}
			</span>
		);
		return disabledReason !== undefined && disabledReason.trim() !== '' ? <Tooltip content={disabledReason} className="w-full">{off}</Tooltip> : off;
	}
	return (
		<AppLink {...marks} href={link.target} external={link.external} className={buttonClasses('chip', 'none', [ROW_CLASS, ...look].filter(Boolean).join(' '))}>
			{children}
		</AppLink>
	);
}
