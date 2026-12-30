# GameHub backend

GameHub's social features use Firebase Authentication (anonymous accounts) and
Firebase Realtime Database. The site remains a static site; this directory holds
the Firebase project configuration and database security rules outside the
`WebsiteGame/` web root.

## Firebase setup

1. Create a Firebase project and register a Web App.
2. Enable **Authentication → Sign-in method → Anonymous**.
3. Create a **Realtime Database**.
4. Copy the Web App's public config values into
   `WebsiteGame/assets/js/firebase-config.js`.
5. From this directory, run `firebase login`, then `firebase use --add` to select
   the project and `firebase deploy --only database` to publish these rules.

The web config is public by design. Database security comes from the rules in
`database.rules.json`, not from hiding the web API key. Never put service account
JSON, admin credentials, or private keys in the web app.

Anonymous profiles are tied to one browser installation. Clearing site data or
switching devices creates a new identity; account linking can be added later.
