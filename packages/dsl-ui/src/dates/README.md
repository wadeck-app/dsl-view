# dates

Date settings and formatting shared by every component that shows a date.

- `index.ts`: published barrel of the folder.
- `dateSettings.ts`: shape, defaults and validation of the date settings (storage is the app's).
- `dateFormatter.ts`: builds the formatter that turns a Date, epoch ms or text into display text.
- `DateFormatContext.tsx`: provider and hook; falls back to the default settings without a provider.

Tests sit next to the code. `dates.productionBundle.test.ts` lives in `../surface`.
