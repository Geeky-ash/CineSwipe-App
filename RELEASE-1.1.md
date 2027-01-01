# CineSwipe 1.1 release checklist

## Before rollout

- Existing installations need the two January migrations in order after the taste matching schema. They have already been applied to the CineSwipe project. Never run the database fixture on live data.
- Run npm ci --ignore-scripts and npm run check. Run tests/community.sql with psql on an empty disposable database. Confirm chat is available only after mutual selection, a block survives restoring passes, and a second vote replaces the first.
- Check phone sign-in, a cold-start invite, a second device joining a night and updating a vote, offline watchlist, and a cancelled sign-in. Test deletion only with a disposable account signed in within five minutes.
- The private journal is per device. The passport uses countries from rated films. Streaming checks run on Profile visits. Message notifications need an open app. There is no background delivery service in this build. Reports store up to 50 recent messages for moderator review in cine_match.blocks. Limit moderator access and define a retention policy before public launch.

## Android

Use JDK 21 and the configured Android SDK. Set CINE_UPLOAD_STORE to the absolute path of the private upload keystore. Supply CINE_UPLOAD_ALIAS, CINE_STORE_PASSWORD and CINE_KEY_PASSWORD through a local secret manager or protected release environment. Keep these out of the web environment and repository.

Run npm run android:release on Windows. The APK and AAB are under android/app/build/outputs. Without signing credentials the artifacts are unsigned and unsuitable for distribution. Verify the APK with apksigner verify --verbose --print-certs, check its certificate against the expected release certificate, verify the AAB with jarsigner and scan the final artifacts. Never use a debug key for publication.

Use internal testing first. Verify the application ID com.webdose.cineswipe, version code 2, deep link return, release certificate, privacy policy, account deletion URL, content rating, moderation contact and data safety disclosures. Confirm existing testers have synced their libraries before changing signing identities.
