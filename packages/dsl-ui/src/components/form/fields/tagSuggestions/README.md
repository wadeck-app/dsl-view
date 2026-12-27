# components/form/fields/tagSuggestions

Tag suggestions for the `suggestions` of `FieldTags`.

- `rankTags.ts`: pure matching and ranking of tags (exact, prefix, word prefix, subsequence, typo). No React, no I/O.
- `useTagSuggestions.ts`: hook that turns a query and a tag list into ranked suggestions.

Tests sit next to the code.
