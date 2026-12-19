# Firestore cancellation rules update

The customer cancellation message shown in the UI means the currently published Firebase Firestore rules are older than the `firestore.rules` file in this project. The local rule file already allows a signed-in customer to change only the `status` field:

- An order from `Confirmed` to `Cancelled`, only when the customer owns that order.
- A test-drive booking from `Scheduled` to `Cancelled`, only when the customer owns that booking.

The local Firestore rules test suite verifies these transitions and rejects cancellation by another user or changes to other fields. Those tests run against the local emulator; they do not publish rules to the live Firebase project.

## Production change required

Publishing Firestore rules changes access control for the live `auto-spot-hub` project. Review `firestore.rules` and the existing published rules in Firebase Console before proceeding. Keep a copy of the currently published rules for rollback.

Only after the project owner explicitly approves this production change, run this command from the project root:

```powershell
npx --yes firebase-tools@15.37.0 deploy --only firestore:rules --project auto-spot-hub
```

This command publishes Firestore rules only. It does not deploy Firebase Hosting. Do not run a Hosting deployment as part of this change.

After successful publication, sign out and sign back in (or refresh the app) and retry cancellation on an order that is still `Confirmed` or an appointment that is still `Scheduled`. Orders already being prepared, shipped, delivered, or cancelled remain non-cancellable by customers.
