# utils/colors

Color maps and contrast math.

- `chipColors.ts`: class maps for the chip hues (active, inactive, tint).
- `hueColors.ts`: OKLCH hue values and the `--hue-*` inline style for a hue.
- `toneClasses.ts`: the single list of text tones and their classes, shared by Text and Icon.
- `contrast.ts`: parses CSS colors, composites them, computes the contrast ratio.
- `onSolidToken.ts`: warns (dev only) when the on-solid color token is missing.
- `fillClasses.ts`: classes for elements that fill their parent; `joinClasses`.

Tests sit next to the code.
