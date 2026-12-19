# Auto Spot Hub — Automated Test Matrix

The current suite contains 100 test cases across 14 files.

| Area | Tests | Coverage |
|---|---:|---|
| Firestore rules | 41 | Profile ownership, order creation/cancellation, test-drive creation/cancellation, review permissions, admin-only records, invalid updates |
| Checkout | 4 | Required fields, PIN-based address verification, valid demo purchase submission, invalid purchase blocked |
| Test-drive form | 7 | Dialog accessibility, empty inventory, earliest allowed date, manual past-date rejection, valid booking submission |
| Profile | 12 | Editable contact email, signed-in email fallback, cancellation confirmation, upcoming/history separation, past-date archival without record deletion |
| Contact form | 2 | Official inbox routing, provider rejection handling |
| Email notifications | 4 | Internal alert routing, customer message routing, missing configuration, provider rejection |
| Reviews | 2 | Community review submission and empty-review rejection |
| Postal lookup | 7 | Invalid PIN, successful lookup, multiple post offices, mismatched data, unavailable service |
| Input validation | 8 | Customer identity/contact field validation |
| Tax calculator | 2 | Demo total calculations |
| Cart storage | 4 | Cart persistence and isolation |
| Header | 3 | Navigation/header rendering |
| Body scroll lock | 3 | Scroll lock lifecycle |
| About | 1 | About content rendering |

## What the automated suite does not prove

- It does not prove that EmailJS will place messages in a recipient's Inbox. Run the browser-only smoke test and inspect EmailJS Email History, Inbox, Spam and All Mail.
- It does not run a full browser end-to-end session against the owner's live Firebase project.
- It does not validate real payment processing; the checkout is a demo and does not process payments.
- Community reviews are stored in browser localStorage and are not purchase-verified or synchronized through Firestore in this build.
- The 100 current tests must be run on the owner's Windows machine after dependency installation. The preparation environment could only run static syntax, import, JSON and asset checks.


Appointment history behavior: cancelled and completed records remain in Firestore and are displayed in History. A still-Scheduled record whose preferred date has passed is shown as Past appointment in History until the showroom updates its status; it is not automatically marked Completed or deleted.
