# Validation status

Last updated: December 19, 2026

## Local Windows verification

The project owner successfully completed the current release check on the Windows development machine.

Dependency installation:
- `npm ci` completed successfully.
- 329 packages were added and 330 packages were audited.
- Zero vulnerabilities were reported.

Release-check command:

```powershell
npx --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-autospot-hub "npm run check"
```

Result: successful exit code 0.

## Verified checks

- Inventory: 28 cars and 28 unique source image URLs; 28/28 local vehicle assets present.
- Brand assets: 17 brand cards; 16 logo sources; 16/16 local SVG logos present.
- TypeScript typecheck: passed.
- Vitest: 14 test files passed; 104 tests passed.
- Firestore rules: 41 emulator-backed tests passed.
- Vite production build: passed; 2317 modules transformed.

## Non-blocking diagnostics

- React component tests printed `act(...)` environment warnings.
- Firestore printed `PERMISSION_DENIED` for intentional security-rule rejection tests.
- Vite warned that the main JavaScript bundle is larger than 500 kB: 995.02 kB minified and 301.22 kB gzip.

These diagnostics did not prevent the checks from passing.

## Not covered by this local run

- Real EmailJS message delivery and inbox placement.
- Production browser end-to-end testing.
- Deployment of Firebase Hosting.
- Deployment of Firestore security rules to the live Firebase project.

The emulator command uses the demo project ID `demo-autospot-hub`; it does not deploy to the live Firebase project.

## Reproducible verification

```powershell
npm ci
npx --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-autospot-hub "npm run check"
```

Production deployment remains a separate, approval-gated action.
