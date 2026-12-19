# Auto Spot Hub — Project Structure

This document maps the main folders and explains where to make common changes.

## Repository map

```text
auto-spot-hub/
├── .github/
│   └── workflows/
│       └── ci.yml                 # GitHub Actions quality gate
├── docs/
│   ├── PROJECT-STRUCTURE.md       # This guide
│   ├── RELEASE-CHECKLIST.md       # Safe release procedure
│   ├── TEST-MATRIX.md             # Automated test coverage and limits
│   └── VALIDATION-STATUS.md       # Verified and pending checks
├── public/
│   └── images/
│       ├── cars/                  # Locally served vehicle photography
│       └── brands/                # Locally served brand marks
├── scripts/
│   ├── set-admin.mjs              # Trusted local admin-claim utility
│   ├── verify-*.mjs               # Inventory and asset checks
│   └── prepare-*.mjs              # One-time asset preparation tools
├── src/
│   ├── assets/                    # Bundled app assets
│   ├── components/                # Reusable screens and UI components
│   ├── data/                      # Vehicle, brand and site configuration
│   ├── lib/firebase.ts            # Firebase client and data operations
│   ├── utils/                     # Tax and PDF helpers
│   ├── App.tsx                    # App state, navigation and view composition
│   ├── index.css                  # Global styles
│   ├── main.tsx                   # React application entry point
│   └── types.ts                   # Shared TypeScript types
├── tests/
│   ├── firestore.rules.test.ts    # Ownership, order, booking and review rules
│   ├── CheckoutView.test.tsx      # Purchase form validation
│   ├── TestDriveModal.test.tsx    # Booking and date validation
│   ├── ProfileView.test.tsx       # Profile editing and cancellations
│   ├── ContactView.test.tsx       # Contact email handling
│   ├── ReviewsSection.test.tsx    # Community review submission
│   └── emailNotifications.test.ts # Email routing and failure handling
├── .firebaserc                   # Firebase project alias
├── firebase.json                 # Hosting and emulator configuration
├── firestore.rules               # Firestore authorization rules
├── package.json                  # Scripts and dependency declarations
├── package-lock.json             # Reproducible dependency versions
├── tsconfig.json                 # TypeScript compiler settings
├── vite.config.ts                # Vite build configuration
└── vitest.config.ts              # Vitest test configuration
```

## Where to make common changes

| Change | File or folder |
|---|---|
| Add or edit a vehicle | `src/data/cars.ts` |
| Add or edit a vehicle brand | `src/data/brands.ts` |
| Change contact details or site identity | `src/data/siteConfig.ts` |
| Change the header or navigation | `src/components/Header.tsx`, `src/components/PageNavigation.tsx` |
| Change the footer and collaborator credits | `src/components/Footer.tsx` |
| Change vehicle cards or catalogue filters | `src/components/CarCard.tsx`, `src/components/CarGrid.tsx` |
| Change vehicle details and gallery | `src/components/CarDetailModal.tsx`, `src/components/CarImageGallery.tsx` |
| Change cart or demo checkout | `src/components/CartDrawer.tsx`, `src/components/CheckoutView.tsx` |
| Change authentication UI | `src/components/AuthModal.tsx` |
| Change Firebase client operations | `src/lib/firebase.ts` |
| Change database permissions | `firestore.rules` |
| Change pricing calculations | `src/utils/taxCalculator.ts` |
| Change PDF order summary | `src/utils/pdfGenerator.ts` |
| Change upcoming/history appointment display | `src/components/ProfileView.tsx` |
| Add automated tests | `tests/` |

## Application flow

1. `src/main.tsx` mounts the React application.
2. `src/App.tsx` owns shared application state, Firebase authentication state, and top-level navigation.
3. Components in `src/components/` render the individual interface sections and call the callbacks supplied by `App.tsx`.
4. `src/data/` supplies the catalogue and site configuration.
5. `src/lib/firebase.ts` communicates with Firebase Authentication and Cloud Firestore.
6. `firestore.rules` enforces authorization on the server side; hiding a button in React is not a security boundary.
7. Vite builds the browser application into `dist/`, which Firebase Hosting publishes.

## Important boundaries

- Do not put Firebase Admin SDK credentials or service-account JSON files in `src/`, `public/`, or Git.
- Browser Firebase configuration is public project configuration; Firestore rules and Firebase Auth claims enforce access.
- The checkout and pricing flow is a demonstration. Browser-calculated totals are not authoritative for real commerce.
- Reviews and contact form interactions have documented demo limitations in `DEPLOYMENT.md` and `SECURITY.md`.
- Do not deploy Firestore rules when only static Hosting content has changed.
