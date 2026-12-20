import React from 'react';

import { useOptionalUrlParam } from '@dsl-ui/context/UrlParamContext.js';
import { PrevNextBar } from '../navigation/_PrevNextBar.js';

export interface PaginationProps {
	/**
	 * URL search param name backing the current page (0-based), e.g. "page". When set,
	 * Pagination reads/writes it directly via UrlParamContext (see useOptionalUrlParam) and
	 * `page`/`onPageChange` are ignored - this is what makes a page click actually trigger a
	 * `$sources` refetch: GenericPageRunner reads the URL, and a typed source whose resolved `params` changed (`$urlParam.<name>`) is restarted; component state alone restarts nothing.
	 */
	urlParam?: string;
	/** Current page (0-based). Ignored when `urlParam` is set. */
	page?: number;
	/** Ignored when `urlParam` is set. */
	onPageChange?: (page: number) => void;
	total: number;
	size: number;
}

/**
 * @registryCategory atomic
 * @registryTags pagination
 */
export function Pagination({ urlParam, page, onPageChange, total, size }: PaginationProps) {
	const [urlPage, setUrlPage] = useOptionalUrlParam(urlParam);
	// total/size come from `$sources`: while they are not loaded yet there is nothing to paginate (and "Page NaN / NaN" to avoid).
	if (!Number.isFinite(total) || !Number.isFinite(size)) {
		return null;
	}
	const totalPages = size > 0 ? Math.ceil(total / size) : 1;
	const rawPage = urlParam ? Number(urlPage ?? 0) || 0 : page ?? 0;
	// A fractional page (?page=1.5) would print "Page 2.5 / 5": pages are whole numbers.
	const activePage = Math.min(Math.max(Math.floor(rawPage), 0), totalPages - 1);
	const changePage = urlParam ? (next: number) => setUrlPage(String(Math.max(0, next))) : onPageChange;

	if (totalPages <= 1 || !changePage) {
		return null;
	}
	return (
		<PrevNextBar
			previousText="Prev"
			nextText="Next"
			atStart={activePage === 0}
			atEnd={activePage + 1 >= totalPages}
			onPrevious={() => changePage(activePage - 1)}
			onNext={() => changePage(activePage + 1)}
			previousReason="This is the first page."
			nextReason="This is the last page."
			size="sm"
			className="mt-3"
		>
			<span>
				Page {activePage + 1} / {totalPages}
			</span>
		</PrevNextBar>
	);
}
