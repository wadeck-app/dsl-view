# feedback

How the outcome of a user action (success, error) reaches the user: notifier context, default banner surface, confirmation context.

- `ActionBanner.tsx`: default feedback surface when the host gives no notifier; newest first, older entries fold behind "+N more".
- `ActionBannerEntry.tsx`: one banner entry with auto-dismiss and inline styles (no CSS shipped).
- `confirm.tsx`: `ConfirmContext` and provider; the host decides how an action is confirmed.
- `notifier.tsx`: `Notification` type, notifier context and the banner state hook.

Tests sit next to the code (`notifier.test.tsx` tests `notifier.tsx`).
