# display/feedback

Alerts, banners, notices, progress, skeletons, spinners and tips.

- `AlertCard.tsx`: dismissible severity card (`variant`, `title`) with icon, edge and screen-reader word.
- `Banner.tsx`: full-width message strip (`variant`); exports the tone icons.
- `FetchSpinner.tsx`: spinner shown while `loading`.
- `InfoTip.tsx`: info button whose card shows an explanation (`label`, `content`).
- `Notice.tsx`: inline notice (`label`, `variant`).
- `NoticeRow.tsx`: notice with an action button (`onClick`, code only).
- `Progress.tsx`: progress bar (optionally split into outcomes).
- `Skeleton.tsx`: shimmering loading placeholder.
- `Spinner.tsx`: spinner (`size`, `label`).
- `_AlertCardClose.tsx`: private: close button of `AlertCard`.
- `_AlertCardHeader.tsx`: private: header of `AlertCard`.
- `_FloatingTip.tsx`: private: tooltip portal.
- `_tooltipCard.ts`: private: tooltip card look.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
