# Pre-deployment validation

## Current verification status — December 19, 2026

The project owner completed the local Windows release check successfully. This verifies the source, tests, Firestore rules in the local emulator, and production build. It does not mean that Firebase Hosting or live Firestore rules have been deployed.

Dependency installation completed with `npm ci`: 329 packages were added, 330 packages were audited, and zero vulnerabilities were reported.

The complete release check was run with:

```powershell
npx --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-autospot-hub "npm run check"
```

The command exited successfully (code 0).

## Verified results

- Inventory validation: 28 cars, 28 unique source image URLs, and all 28 local vehicle assets present.
- Brand assets: 17 brand cards, 16 logo sources, and all 16 local SVG logos present.
- TypeScript typecheck passed.
- Vitest: 14 test files and 104 tests passed, including 43 Firestore rules tests.
- Vite production build passed.

## Non-blocking warnings

- React `act(...)` environment warnings appeared during component tests.
- Firestore `PERMISSION_DENIED` messages appeared in tests that intentionally verify denied access.
- The main JavaScript bundle is 995.02 kB minified and 301.22 kB gzip, exceeding Vite's 500 kB warning threshold.

These warnings did not cause the release check to fail.

## Still requires separate verification

- Actual EmailJS delivery and inbox placement.
- Browser end-to-end testing against the production Firebase project.
- Live Firebase Hosting deployment.
- Live Firestore security rules deployment.

The checkout remains a demo flow and does not process real payments.

## Release gate commands

Run these locally before a future release:

```powershell
npm ci
npx --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-autospot-hub "npm run check"
git diff --check
git status --short
```

Review all source changes and environment configuration before any production release. Do not deploy Hosting or Firestore rules without explicit release approval.
