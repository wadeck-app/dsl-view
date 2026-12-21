// @experiment ab-variant 2026-12-21 pure logic of the throwaway scrollbar lab, deleted once the user picks a variant

export const SCROLLBAR_VARIANTS = [
	{ id: '1', label: '1 Fade', name: '1 - Thin thumb, fades out when idle' },
	{ id: '2', label: '2 Inset', name: '2 - Rounded track inset from the corners' },
	{ id: '3', label: '3 Hover', name: '3 - Thumb only while the pointer is over the area' },
	{ id: '4', label: '4 Wide', name: '4 - Wider rounded track with padding' },
	{ id: '5', label: '5 Line', name: '5 - Minimal line (2px)' },
] as const;

export type ScrollbarVariantId = (typeof SCROLLBAR_VARIANTS)[number]['id'];

export const DEFAULT_VARIANT: ScrollbarVariantId = '1';
export const STORAGE_KEY = 'showcase.scrollbarLab.variant';

const isVariantId = (value: unknown): value is ScrollbarVariantId => SCROLLBAR_VARIANTS.some(v => v.id === value);

/** The stored choice. Nothing stored or no storage: the default. An unknown value or a throwing storage is reported, then the default. */
export function readVariant(storage: Pick<Storage, 'getItem'> | undefined): ScrollbarVariantId {
	if (storage === undefined) {
		return DEFAULT_VARIANT;
	}
	let stored: string | null;
	try {
		stored = storage.getItem(STORAGE_KEY);
	} catch (error) {
		console.warn(`[scrollbar lab] cannot read ${STORAGE_KEY} (${error instanceof Error ? error.message : String(error)}); using variant ${DEFAULT_VARIANT}. The choice will not persist.`);
		return DEFAULT_VARIANT;
	}
	if (stored === null) {
		return DEFAULT_VARIANT;
	}
	if (!isVariantId(stored)) {
		console.warn(`[scrollbar lab] ${STORAGE_KEY} holds "${stored}", not one of ${SCROLLBAR_VARIANTS.map(v => v.id).join(', ')}; using variant ${DEFAULT_VARIANT}.`);
		return DEFAULT_VARIANT;
	}
	return stored;
}

export function writeVariant(storage: Pick<Storage, 'setItem'>, id: ScrollbarVariantId): void {
	if (!isVariantId(id)) {
		throw new Error(`[scrollbar lab] unknown variant "${String(id)}"; use one of ${SCROLLBAR_VARIANTS.map(v => v.id).join(', ')}.`);
	}
	storage.setItem(STORAGE_KEY, id);
}

/** Class of a scroll container: the `sblab` prefix scopes every rule of the lab stylesheet, so nothing leaks outside the lab. */
export const variantClass = (id: ScrollbarVariantId): string => `sblab sblab--${id}`;

export const wrapperAttributes = (id: ScrollbarVariantId): { 'data-sblab-variant': ScrollbarVariantId } => ({ 'data-sblab-variant': id });

/** What the registry and the generated known keys say about the lab component (it reads no DSL key). */
export const LAB_ENTRY_META = { name: 'ScrollbarLab', category: 'composite', tags: ['lab', 'scrollbar', 'experiment'], knownKeys: [] as string[] } as const;
