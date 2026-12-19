# Auto Spot Hub — Release Audit

## Project status

Auto Spot Hub is a portfolio/demo automotive marketplace. It is suitable for source review and a controlled demo after owner-side validation. It is not a production payment or vehicle-fulfilment platform.

## Current project changes

- Uses the official EmailJS Gmail-connected service for contact enquiries, showroom alerts, and customer notifications.
- Sends customer confirmations for orders and test-drive requests, plus customer cancellation and status messages.
- Sends internal showroom notifications for new bookings/orders and cancellations.
- Makes the profile contact-email field editable without changing the Firebase sign-in address.
- Rejects past dates in the test-drive form and rechecks the date at submission.
- Keeps Firestore cancellation permission limited to the owner changing only status from Confirmed/Scheduled to Cancelled.
- Moves cancelled/delivered orders out of My Orders and into a combined History view; Upcoming contains only scheduled appointments today or later.
- Limits the combined History view to the six most recent terminal order and appointment records.
- Includes component tests for checkout, test-drive, profile, contact, reviews, history retention, and email notification behaviour, plus Firestore authorization tests.
- Includes only the browser-public EmailJS values needed for the standalone local preview; `.env` remains Git-ignored. No EmailJS private key, Gmail password, Firebase service-account credential, dependencies, or generated build output is included.

## Current static verification

- 28/28 vehicle assets validated.
- 16/16 brand SVG assets validated.
- 51 TypeScript/TSX files syntax-transpiled with zero syntax diagnostics.
- 58 JavaScript/TypeScript files scanned with no unresolved relative imports.
- 9 project JSON files parsed successfully.
- 104 automated test cases are present in the test suite.

## Windows release verification (December 19, 2026)

The project owner ran `npm ci`: 329 packages were added, 330 packages were audited, and zero vulnerabilities were reported.

The complete Firestore Emulator-backed release check was run with:

```powershell
npx --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-autospot-hub "npm run check"
```

The command exited successfully (code 0). Results:
- Inventory validation: 28 cars and 28 unique source image URLs; all 28 local vehicle assets present.
- Brand assets: 17 brand cards; 16 logo sources; all 16 local SVG logos present.
- TypeScript typecheck passed.
- Vitest: 14 files and 104 tests passed, including 43 Firestore rules tests.
- Vite production build passed.

The build reports a non-blocking large-chunk warning for the main JavaScript bundle (995.02 kB minified; 301.22 kB gzip). React `act(...)` environment warnings and Firestore `PERMISSION_DENIED` messages from expected access-denial tests did not cause test failures.

Real EmailJS message delivery, production browser end-to-end testing, and live Firebase Hosting/Firestore deployment have not been verified by this local release check.

See `docs/VALIDATION-STATUS.md` for the exact verification boundary and required owner-side checks.

## Production work still required

1. Use a trusted backend for authoritative pricing, taxes, inventory and order creation.
2. Integrate a payment provider and verify payments server-side before accepting real orders.
3. Move profile avatars to Firebase Storage with upload validation.
4. Persist reviews through a trusted service and verify purchases before marking reviews verified.
5. Add atomic test-drive slot reservation and availability checks.
6. Configure Firebase App Check, abuse/rate controls, monitoring and trusted audit logging.
7. Configure and test EmailJS allowed origins and inbox placement.

Do not present the demo checkout as collecting payments or issuing refunds.
