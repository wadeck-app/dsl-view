import { validatedDataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';

export const ROW_ATTRIBUTE = 'data-dsl-list-row';

// Geometry is the row's own (size none): the variant `chip` is geometry only, so every colour here is a token and none fights a variant.
// A row is one line, left-aligned (the base centres), at least 32px high; the accent border keeps its width at rest so selecting a row
// never moves its content. Selected is the primary tint, current only a bolder name.
// @formatter:off
export const ROW_LAYOUT = 'w-full min-h-8 !justify-start text-left text-sm gap-2 px-3 py-1.5 border-l-2 border-transparent text-content';
export const ROW_CLASS = ROW_LAYOUT + ' hover:bg-muted-bg';
// A link row that is off: no hover tint, the forbidden cursor, faded as an off button is.
export const ROW_OFF_CLASS = ROW_LAYOUT + ' cursor-not-allowed opacity-50';
export const SELECTED_CLASS = 'border-l-primary bg-primary-light hover:bg-primary-light';
export const CURRENT_CLASS = 'font-semibold';
// @formatter:on

export const dataAttributes = (data: unknown) => validatedDataAttributes('ListRow', data);

export interface RowLink {
	target: string;
	external: boolean;
}
