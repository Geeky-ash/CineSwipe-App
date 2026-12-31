# CineSwipe Android security and release verification

## Release policy

Only install APKs from the official [GitHub releases](https://github.com/Geeky-ash/CineSwipe-App/releases)
after the associated release notes identify the source commit, APK SHA-256,
signing certificate fingerprint, and successful security and Android test results.
The CI test APK is for automated tests, not a production release.

Do not disable antivirus, restore or allow a flagged download, or install it
while a detection is unresolved. Report the detection name and filename through
GitHub's security advisory reporting channel if available. Do not include
passwords, access tokens or signing keys.

## 2026-12-31 Android build investigation

The reported Defender detection identified the generated Profile JavaScript
inside GitHub Actions artifact 18331108380 (run 52968447814).
The sample was statically inspected on a disposable GitHub runner, not run.

- Original APK SHA-256: `178b8e96beaf60a8e541e4d1b0c0dfbe76e85c36918c3ce90a197fdf3c772b93`.
- Flagged JS SHA-256: `e9d500c44ca0b889935e7e27386f889a65a12bbadf1c5584b46f0ccda0d82a53`.
- The same JS was reproduced byte-for-byte by a fresh locked source build.
- npm verified 640 registry signatures and 87 package attestations.
- ClamAV reported zero infected files in the original APK and extracted JS.

These results are evidence against unexpected alteration, not proof that
Defender was incorrect. The exact detection has not been adjudicated by Microsoft.
See [the isolated investigation run](https://github.com/Geeky-ash/CineSwipe-App/actions/runs/52980285027).

Separately, the npm audit found 33 known advisories. The reviewed upgrade
reduced the report to zero critical, zero high and four moderate findings, all
associated with the dev-only Workbox/glob/minimatch build dependency chain.
Capacitor Android is now 8.7.2, beyond
[GHSA-rvm3-566m-v7fv](https://github.com/advisories/GHSA-rvm3-566m-v7fv).
Vite 8.4.6 with the compatible SWC React plugin passed the clean install,
registry signature verification (587 packages, 176 attestations), lint, 34 original
tests and production web build in [the candidate run](https://github.com/Geeky-ash/CineSwipe-App/actions/runs/53012465533).
The four remaining moderate findings are tracked for follow-up and are not
evidence that the flagged JS contained malware.

## Required release checks

1. Use a fresh checkout with the reviewed lockfile. Install dependencies with
   lifecycle scripts disabled and verify registry package signatures.
2. Require `npm audit --audit-level=high` to succeed. Do not treat an
   unavailable registry or scanner as a successful check.
3. Verify the Gradle wrapper and distribution checksums, build the native app,
   and verify its APK signature.
4. Scan both the compiled web assets and APK using updated malware signatures.
5. Install the CI test build on an isolated emulator and exercise the login
   callback, including cold start. Test an actual sign-in on the final build.
6. Sign the production release through the trusted release signing process.
   Scan **the exact final signed file** and publish its SHA-256 and certificate
   fingerprint alongside it. Hold distribution if any security finding remains
   unresolved, including a Defender warning.

No new Android release should be published until these checks are complete.
