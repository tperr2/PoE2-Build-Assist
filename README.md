# PoE2-Build-Assist
Intelligent Path of Exile 2 build optimizer

## Project status
Duelist-first, dual-sword theorycrafting preview. Recommendations are model estimates, not verified in-game DPS. The official passive-tree import still requires real-tree validation. This is an unofficial fan project, not affiliated with Grinding Gear Games.

## Windows updates
The v1.2.1 updater bootstrap checks this repository's latest stable GitHub release at startup. Installation requires explicit approval. It verifies the ZIP's SHA-256 checksum, backs up application files, and preserves local game data and saved builds. `Check-AppUpdate.cmd` checks manually; `Launch.cmd --offline` skips the check; `Rollback.cmd` restores a compatible backup.

## Release publishing contract
1. Build and test the complete application package; keep character data, downloaded game assets, caches, credentials, and generated Workspace.html out of release artifacts.
2. Set `APP-VERSION.txt` to the three-part version (e.g. `1.2.1`). Keep it consistent with the release tag and package name.
3. Create a stable GitHub release tagged `vX.Y.Z`, with the full `PoE2-Build-Assist-vX.Y.Z.zip` and a companion `PoE2-Build-Assist-vX.Y.Z.zip.sha256` containing only its hexadecimal SHA-256 digest. The ZIP must contain the supported application files directly at its root, not inside a wrapper folder.
4. Keep the release a draft until both assets and release notes are ready. Do not publish unreviewed changes or prereleases to the stable channel.
5. Verify the published release and test a Windows upgrade and rollback on a disposable copy before relying on it.

The initial release still needs to be uploaded and published. SHA-256 checks integrity, not trust in the publisher. Keep repository write access restricted and a separate backup of the initial local installation. Windows updater execution has not yet been independently tested.

[Releases](https://github.com/tperr2/PoE2-Build-Assist/releases)
