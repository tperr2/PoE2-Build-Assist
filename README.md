# PoE2 Build Assist

Unofficial Duelist-first build optimizer. Recommendations remain estimates. Official game-tree and in-game DPS validation are outstanding.

## Releases

[Download stable releases](https://github.com/tperr2/PoE2-Build-Assist/releases). Existing installations use Launch.cmd or Check-AppUpdate.cmd to check, verify, and install releases with user approval.

## Automated release pipeline

The source lives in app/. To release a new version, finish and test all source changes, update app/APP-VERSION.txt, and **change release-tools/RELEASE-VERSION.txt last** (or include it in the same atomic commit). The publishing workflow runs only on main when the release marker or workflow changes, or by explicit manual dispatch. The versions must match. Never reuse a published tag.

The initial 1.4.0 run imports missing unchanged files from the pinned, SHA-256-verified v1.2.1 archive, reconstructs the current tests and validation report, verifies each of the 19 original v1.4.0 application files by SHA-256, and commits the full source. Future versions build directly from source. The HTML is regenerated from ui.html, engine.js and legacy.js. The pipeline runs syntax and engine tests, packages only the updater's allowlisted files and creates a SHA-256 checksum. It publishes a draft first, checks assets, then makes it stable. No downloaded game data, credentials, caches, or personal builds are packaged.

Windows installation and rollback, live game data, and true game-mechanical parity require separate testing. Checksums establish integrity, not independent publisher identity.

Release notes: release-tools/RELEASE-NOTES.md. Do not enable publication from pull requests or untrusted branches. Keep repository write access restricted.
