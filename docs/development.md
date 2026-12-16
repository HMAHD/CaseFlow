# Build, test and release

[Home](../README.md) · [Architecture](architecture.md) · [Workflow](https://github.com/HMAHD/CaseFlow/blob/v0.6.0/.github/workflows/windows.yml)

## Reproduce the preview

Use Git and Node.js 22. Check out the release tag to reproduce the documented app.

```sh
git clone --branch v0.6.0 https://github.com/HMAHD/CaseFlow.git
cd CaseFlow
npm ci
npm run build
```

Open `dist/index.html` in a browser. For new work, start a branch from the current development branch. Keep test data synthetic and out of release bundles.

## Desktop

Install Rust stable. On Windows use the MSVC toolchain, C++ Build Tools, Windows SDK and WebView2. Run `npm run desktop` for the Windows NSIS installer.

On macOS install Xcode Command Line Tools. From the repository root run the same app build used by CI.

```sh
rustup target add x86_64-apple-darwin aarch64-apple-darwin
npx tauri icon src-tauri/icons/icon.png -o generated-icons
cp generated-icons/icon.icns src-tauri/icons/
npm run desktop -- --target universal-apple-darwin --bundles app
```

The app is under `src-tauri/target/universal-apple-darwin/release/bundle/macos/`. CI verifies both architectures, applies an ad hoc signature, creates a disk image and verifies it. Keep generated icons out of source commits.

## Test before packaging

Build the frontend first. Run the following from the repository root with Python and a virtual environment active.

```sh
python -m pip install playwright openpyxl
python -m playwright install chromium
python tests/preview.py
python tests/workspace.py
python tests/recovery.py
python tests/excel_copy.py
cargo test --release --manifest-path src-tauri/Cargo.toml
```

Set `CHROMIUM_PATH` if using an existing Chromium executable. The first browser test checks editing, reload, PDF generation and archived reports. The second creates a synthetic workbook and checks profile editing, estimates, duplicate handling, corrections and partial import. Delete `dist/test.xlsx` after testing and use a clean build directory for packaging. The third test covers worksheet mapping, dates, status groups, export, damaged-file rejection and restore. The fourth suite checks a synthetic workbook round trip, external edits, formula preservation and older unverified records. Rust tests check stale-write protection, recovery and exclusive file creation. Run the browser tests locally because the release workflow currently runs only the Rust test on Windows.

## Release process

1. Match version numbers in package.json, the npm lockfile, Cargo.toml and tauri.conf.json. Update CHANGELOG.md and release notes.
2. Review the diff for credentials and private data. Run the tests and check the installer configuration.
3. A push to a branch named `release/vX.Y.Z` starts publication. The branch name must match the package version. Use a fresh tag. Ordinary branch pushes build artifacts without publishing a release.
4. Once Windows and macOS succeed, the publish job creates a GitHub prerelease with an EXE, a DMG and SHA256SUMS.txt. Inspect the release assets, compare checksums and test the installed apps.

On macOS use `shasum -a 256 CaseFlow-0.6.0-macOS-universal.dmg`. On Windows use `Get-FileHash .\CaseFlow_0.6.0_x64-setup.exe -Algorithm SHA256`. Compare the full digest with the matching filename in SHA256SUMS.txt.
