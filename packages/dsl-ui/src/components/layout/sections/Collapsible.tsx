import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { dataAttributesOf, textOf } from '@dsl-ui/utils/stack/stackSemantics.js';
import * as RadixCollapsible from '@radix-ui/react-collapsible';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { ChevronDown } from 'lucide-react';

export interface CollapsibleProps {
    /** The row's text. Give `title` or `header`. */
    title?: string;
    /**
     * The row's content when it is more than a text: an icon, a name and chips side by side. It fills the rest of the toggle row
     * (the chevron stays before it) and replaces `title`.
     * @slot tag:atomic, tag:composite
     */
    header?: React.ReactNode;
    defaultOpen?: boolean;
    /** Controls the open state from the page (with `onOpenChange`). Without it the row keeps its own state, starting at `defaultOpen`. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /**
     * `false` for a row that has nothing to open (a list where only some rows have details): the header is shown as plain content, not a
     * button, the content is not rendered, and the room of the chevron is kept so the titles line up with the rows that expand. Default true.
     */
    expandable?: boolean;
    /** The id of the row, so a link (`#step-3`) can jump to it; it then keeps clear of the sticky bar of the shell when scrolled to. */
    id?: string;
    /** Space inside the body: `md` (default, 12px / 8px), `sm` (8px / 4px) or `none` (the rows of the body bring their own padding and dividers and touch the border). The header is not changed. */
    padding?: 'none' | 'sm' | 'md';
    /**
     * The toggle row of a dense list (a log line): no padding, no hover fill, no rounding and no bold; the text size and colour are those of the page around it. The body
     * padding (`padding`) is not changed. @default false
     */
    bare?: boolean;
    /**
     * What is drawn before the header instead of the chevron (a mark of your own); `false` draws neither the chevron nor the room for it. On a row with nothing to open
     * (`expandable` false) it takes the place of the empty spacer. Unset: the chevron (the spacer when nothing opens).
     * @slot tag:atomic
     */
    marker?: React.ReactNode;
    /**
     * The parts of the header (an icon, a name, chips) flow onto further lines when the row is narrow, instead of staying on one line. Applies to a header given as `header`. @default false
     * @slot tag:atomic
     */
    wrap?: boolean;
    /**
     * Drawn at the end of the toggle row, outside the toggle: it does not open or close the body (a time, a menu button). It stays visible open or closed, and on a row with nothing to open.
     * @slot tag:atomic, tag:composite
     */
    trailing?: React.ReactNode;
    /** A tooltip on the whole toggle (the marker and the header), also read as its description. Reported and not drawn on a row with nothing to open (`expandable` false). */
    tooltip?: React.ReactNode;
    /**
     * `plain` (default): the toggle row is drawn on the page. `panel`: the toggle row and `trailing` sit in ONE muted strip (muted fill, bottom border) that heads the body,
     * for a section that reads as a panel (a card header with an action at its end). The body is unchanged. An unknown value is reported and drawn as `plain`.
     * @default 'plain'
     */
    look?: 'plain' | 'panel';
    /** Data attributes (`data-step`...) are passed to the root element. */
    [dataAttribute: `data-${string}`]: string | undefined;
    /**
     * @slot tag:atomic, tag:composite, tag:disposition
     */
    children: React.ReactNode;
}

const TRIGGER_CLASS =
    'flex items-center gap-2 w-full py-2 px-3 text-sm font-medium text-content hover:bg-muted-bg rounded cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-solid)] focus:ring-inset';

// The bare row: the text of the page around it, a ring on keyboard focus only.
const BARE_TRIGGER_CLASS = 'flex items-center gap-1.5 w-full text-left text-inherit cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-solid)] focus-visible:ring-inset';
const BARE_STATIC_ROW_CLASS = 'flex items-center gap-1.5 w-full text-inherit';

// The toggle row without the hover and the pointer: nothing to press.
const STATIC_ROW_CLASS = 'flex items-center gap-2 w-full py-2 px-3 text-sm font-medium text-content';

// The strip of the `panel` look, in full class names (Tailwind reads the source text). A plain row has none. The hover of the toggle moves to `bg-bg-secondary`: on the strip's own muted fill `hover:bg-muted-bg` would show nothing.
const LOOK_STRIP = { plain: '', panel: 'bg-muted-bg border-b border-border' } as const;
const PANEL_TRIGGER_CLASS = 'flex items-center gap-2 w-full py-2 px-3 text-sm font-medium text-content hover:bg-bg-secondary rounded cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-solid)] focus:ring-inset';

// Full class names: Tailwind reads the source text.
const BODY_PADDING = { none: '', sm: 'px-2 py-1', md: 'px-3 py-2' } as const;

const CHEVRON_CLASS =
    'h-4 w-4 shrink-0 text-content transition-transform duration-200 -rotate-90 group-data-[state=open]:rotate-0';

/**
 * @registryCategory disposition
 * @registryTags collapsible accordion expandable
 */
export function Collapsible({ title, header, defaultOpen = false, open, onOpenChange, expandable = true, id, padding = 'md', bare = false, marker, wrap = false, trailing, tooltip, look, children, ...rest }: CollapsibleProps) {
    if (title === undefined && (header === undefined || header === null)) {
        reportAuthoringMistake('[Collapsible] needs a `title` or a `header`: the toggle row would be empty.');
    }
    const strip = classFor('Collapsible', 'look', look, LOOK_STRIP, 'plain');
    const panel = strip !== '';
    const bodyPadding = classFor('Collapsible', 'padding', padding, BODY_PADDING, 'md');
    const rowId = textOf('Collapsible', 'id', id);
    const anchor = rowId === undefined ? '' : ' scroll-mt-shell-stack';
    const dataAttributes = dataAttributesOf(rest);
    const headerClass = `flex min-w-0 flex-1 items-center gap-2 text-left${wrap ? ' flex-wrap gap-y-0.5' : ''}`;
    const hasTrailing = trailing !== undefined && trailing !== null;
    const hasTooltip = tooltip !== undefined && tooltip !== null && tooltip !== '';
    if (hasTooltip && expandable === false) {
        reportAuthoringMistake('[Collapsible] tooltip needs a row that opens (expandable true): it is not drawn on a row with nothing to open.');
    }
    const rowClass = bare ? BARE_STATIC_ROW_CLASS : STATIC_ROW_CLASS;
    // `marker` false: nothing before the header; a node: that node; unset: the chevron (an empty spacer when nothing opens).
    const staticMarker = marker === false ? null : marker !== undefined && marker !== null ? marker : <span data-collapsible-spacer="" aria-hidden="true" className="h-4 w-4 shrink-0" />;
    const openMarker = marker === false ? null : marker !== undefined && marker !== null ? marker : <ChevronDown className={CHEVRON_CLASS} aria-hidden="true" />;
    if (expandable === false) {
        return (
            <div id={rowId} className={`group w-full${anchor}`} {...dataAttributes}>
                <div className={panel ? `${rowClass} ${strip}` : rowClass} data-collapsible-strip={panel ? '' : undefined}>
                    {staticMarker}
                    {header !== undefined && header !== null ? <span className={headerClass}>{header}</span> : <span className="min-w-0 flex-1 text-left">{title}</span>}
                    {hasTrailing ? <span className="ml-auto shrink-0">{trailing}</span> : null}
                </div>
            </div>
        );
    }
    const trigger = (
        <RadixCollapsible.Trigger className={bare ? BARE_TRIGGER_CLASS : panel ? PANEL_TRIGGER_CLASS : TRIGGER_CLASS}>
            {openMarker}
            {header !== undefined && header !== null ? <span className={headerClass}>{header}</span> : <span className="min-w-0 flex-1 text-left">{title}</span>}
        </RadixCollapsible.Trigger>
    );
    const toggle = hasTooltip ? <Tooltip fill content={tooltip}>{trigger}</Tooltip> : trigger;
    // The trailing node sits beside the toggle, not in it: pressing it does not open the body.
    const toggleRow = hasTrailing ? (
        <div className={`flex w-full items-center gap-2${panel ? ` ${strip}` : ''}`} data-collapsible-strip={panel ? '' : undefined}>
            <div className="flex min-w-0 flex-1">{toggle}</div>
            <span className={panel ? 'shrink-0 pr-3' : 'shrink-0'}>{trailing}</span>
        </div>
    ) : panel ? (
        <div className={`flex w-full items-center ${strip}`} data-collapsible-strip="">{toggle}</div>
    ) : toggle;
    return (
        <RadixCollapsible.Root defaultOpen={defaultOpen} open={open} onOpenChange={onOpenChange} id={rowId} className={`group w-full${anchor}`} {...dataAttributes}>
            {toggleRow}
            <RadixCollapsible.Content className="overflow-hidden data-[state=open]:animate-none">
                <div className={bodyPadding}>
                    {children}
                </div>
            </RadixCollapsible.Content>
        </RadixCollapsible.Root>
    );
}
