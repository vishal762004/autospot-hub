# Auto Spot Hub — Safe Release Checklist

Use this checklist before publishing changes. The live Firebase site is a production-facing resource; local testing and a GitHub pull request must happen first.

## 1. Protect the current release

- [ ] Confirm the correct project folder and current Git branch.
- [ ] Confirm the Firebase project is `auto-spot-hub` before any Firebase command.
- [ ] Review `git status` and preserve a clean rollback point.
- [ ] Never commit `node_modules/`, `dist/`, service-account credentials, or local secrets.

## 2. Install and validate

Requirements: Node.js 22.12+, Java 21+ for the Firestore Emulator, and Firebase CLI 15.37+.

```powershell
npm ci
npx --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-autospot-hub "npm run check"
```

`npm run check` runs inventory checks, brand and local image checks, TypeScript, Vitest, and the production build. Stop if any command fails. Do not treat a partial run as a successful release check.

## 3. Review and push through a pull request

Create a feature branch rather than committing directly to `main`:

```powershell
git switch -c <short-description>
git status
git add <reviewed-files>
git diff --cached
git commit -m "Describe the change"
git push -u origin <short-description>
```

Open a pull request into `main`. Review the complete diff and wait for the GitHub Actions CI job to pass before merging.

## 4. Deploy Hosting only when approved

After the pull request is merged and the local `main` branch is updated:

```powershell
git switch main
git pull origin main
npm ci
npm run build
firebase login
firebase use auto-spot-hub
firebase deploy --only hosting --project auto-spot-hub
```

The Hosting-only command is appropriate for UI/source changes that do not modify Firestore rules. If Firestore rules change, separately review the old and new rules and run the emulator security tests before considering a rules deployment.

## 5. Verify the live website

- [ ] Open `https://auto-spot-hub.web.app` in a private/incognito browser window.
- [ ] Check the homepage, navigation, catalogue, search, filters, detail modal, cart and footer.
- [ ] Check sign-in and profile flows using a test account.
- [ ] Check browser console and network errors.
- [ ] Confirm the deployed version matches the reviewed pull request.

## Rollback principle

If a deployment behaves incorrectly, stop making additional changes. Use Firebase Hosting's release history to restore the previous known-good Hosting release, then investigate locally. Do not make unreviewed Firestore rule changes as a rollback shortcut.
