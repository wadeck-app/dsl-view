# components/table

Data table and its toolbar parts: search, filters, sorting, pagination, bulk actions. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/table/<File>.js`, so files here are never moved or renamed.

- `index.ts`: published barrel of the folder.
- `DataTable.tsx`: the generic table component.
- `DataTable.schema.ts`: intentionally empty, the node schema is generated (see `../../schemas`).
- `columnFormats.ts`: registry of app-registered column formats.
- `SortableColumn.tsx`: sortable column header.
- `SearchBar.tsx`, `FilterBar.tsx`, `FilterChips.tsx`: search and filter controls.
- `usePersistedFilter.ts`, `persistedFilterCodec.ts`: filter state kept in a URL search param.
- `Pagination.tsx`: page controls.
- `BulkActionsToolbar.tsx`, `_BatchActionsBar.tsx`: actions on selected rows.

Tests and stories sit next to the code.
