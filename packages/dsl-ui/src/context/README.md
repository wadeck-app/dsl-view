# context

React contexts and the hook that read host-provided state.

- `ThemeContext.ts`: current theme mode (`light` or `dark`) and its setter.
- `useTheme.ts`: reads and persists the theme mode, ignoring stored values that are not valid.
- `UrlParamContext.tsx`: URL search-param service that controls such as `SearchBar` and `Pagination` read and write.

Tests sit next to the code.
