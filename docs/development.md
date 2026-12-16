# Build and release

Use Node 22, Python 3.12, stable Rust and the platform prerequisites for Tauri 2. Run these commands from the repository root.

```bash
npm ci
npm run build
python -m pip install playwright openpyxl
python -m playwright install chromium
for test in tests/*.py; do python "$test" || exit 1; done
cargo test --release --manifest-path src-tauri/Cargo.toml
npm run desktop
```

Use only synthetic fixtures. Tests write temporary files in dist, so clean the build output before packaging. Never place private material in dist.

## Workflow

Pushes, manual runs and PRs into main run browser, Windows and Mac checks. Windows builds the current-user NSIS installer, runs a silent installation on a fresh runner, checks the installed AMD64 executable and produces a setup SHA-256 file. The Mac job builds both CPU slices, verifies the universal executable, applies an ad hoc signature and verifies the DMG.

The build artifacts are under the corresponding Actions run. No release is published by the develop-to-main PR. After review, merge and explicit release approval, push a release/v1.0.0 branch pointing to the approved main commit. The version guard must match package.json. Publishing requires all three jobs and uploads Setup, the DMG and SHA256SUMS.txt. Never force an existing release tag. Review docs/release-checks.md and docs/release-notes.md before distribution.
