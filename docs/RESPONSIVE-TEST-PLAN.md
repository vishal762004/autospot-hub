# Auto Spot Hub responsive test plan

This checklist supplements the automated tests. Run it against the local development server before approving a release.

## Viewport matrix

| Profile | CSS viewport | Main risk to check |
|---|---:|---|
| Compact phone | 320 × 568 | No horizontal overflow; close control remains visible |
| Android phone | 360 × 640 | One-column fields; form body scrolls independently |
| Modern phone | 390 × 844 | Date/time controls fit; on-screen keyboard does not hide the active field |
| Small landscape phone | 844 × 390 | Short viewport; title and close control remain visible |
| Tablet portrait | 768 × 1024 | Two-column fields; comfortable spacing |
| Tablet landscape | 1024 × 768 | Dialog remains centered and within viewport |
| Desktop | 1366 × 768 | Form stays within the viewport with independent scrolling |

## Test-drive dialog checks

- Open the dialog while the page is at the top and while the page is scrolled well below the header.
- Confirm the title and × close button remain visible while scrolling the form.
- Confirm only the dialog body scrolls; the page behind the dialog stays locked.
- Confirm the close button, Escape key, and backdrop click close the dialog when it is idle.
- Confirm keyboard Tab and Shift+Tab stay within the dialog.
- Confirm the original page scroll state is restored after closing.
- Confirm fields stack on narrow phones and use two columns on wider screens without horizontal overflow.
- Confirm the email field is present and required.
- Confirm blank fields and invalid email are rejected by browser validation.
- Confirm a past date is rejected and the date defaults correctly in the user's local time zone.
- Confirm an empty vehicle list displays a safe message and disables booking.
- Confirm a rejected/failed booking displays an error and keeps the dialog open.
- Confirm repeated clicks cannot submit a second booking while the first request is pending.
- Confirm a successful booking displays its confirmation state and closes after the confirmation interval.
- Repeat at 200% browser zoom and with long names/addresses.

## Release boundary

Automated checks and the local viewport checklist do not replace real-device testing on iOS Safari and Android Chrome. Do not deploy or push to GitHub until the local checks pass and the owner explicitly approves release.
