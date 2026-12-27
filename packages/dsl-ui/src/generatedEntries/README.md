# generatedEntries

Package-level tests that run components through the REAL generated registry and a real `GenericPageRunner`, as a YAML page does. Need a built `dsl-renderer`. No source files.

- `generatedEntries.typecheck.test.ts`, `generatedEntries.schemaRefs.test.ts`: generated entries type-check and schema references resolve.
- `generatedEntries.nodeFields.test.tsx`, `generatedEntries.bind.test.tsx`, `generatedEntries.searchBarBind.test.tsx`: YAML fields and `bind` reach the components.
- `generatedEntries.actionButton.test.tsx`, `generatedEntries.badge.test.tsx`, `generatedEntries.dialogForm.test.tsx`: page actions run from ActionButton, Badge remove and DialogForm.
- `generatedEntries.fill.test.tsx`: fill props reach the components and keep the DOM chain.
- `generatedEntries.payloadPage.test.tsx`: the edit, validate, then push page.
- `generatedEntries.remount.test.tsx`: remount behaviour of entries.
