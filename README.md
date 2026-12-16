# CaseFlow 0.4 preview

Use synthetic cases only. The desktop app saves the preview workspace as a versioned JSON document in preview.sqlite under the local app data directory. First launch imports the current WebView preview data if available. The standalone HTML uses browser storage only. No authentication, licensing or Excel connection yet.

Run `npm ci` and `npm run build` with Node 22. Open dist/index.html. For Windows install Rust stable MSVC, C++ build tools, Windows SDK and WebView2, then run `npm run desktop`. The Windows workflow builds an unsigned preview installer.

Open a case to update it. Friday review uses local Saturday through Friday dates and the current status at snapshot time. Save a snapshot before printing. Reopening a case removes it from current completions. Draft notes are temporary.

## SharePoint integration milestone

Confirm whether the workbook is available via a OneDrive synced folder. Test against a separate approved copy. Map headers by sheet, verify unique keys and check formulas, formatting and row bounds after reopening. Queue edits in SQLite. Compare the last imported version before writing, stop on conflicts or locks and retain a recovery copy. Distinguish local Excel save from verified SharePoint upload. Never treat an unverified upload as synced.

## Verify the browser preview

After building, install Python Playwright with `python -m pip install playwright` and run `python -m playwright install chromium`. Run `python tests/preview.py` from the project root. Set CHROMIUM_PATH to use an existing Chromium installation. The test checks case editing, persistence after reload, PDF generation and archived snapshot isolation.

## Desktop previews

Download the universal Mac DMG (Intel and Apple Silicon) or the Windows x64 setup executable from GitHub Releases. The Mac preview is ad hoc signed and has no Apple notarization. Windows is unsigned. Check SHA256SUMS.txt against your download.

Push a release/vX.Y.Z branch matching package.json and both Tauri version fields to publish a new prerelease. Both platforms must pass before publication. The workflow checks both architectures with lipo. Each release uses a fresh version tag.

Run the additional customer, estimate and synthetic XLSX test after installing openpyxl and Playwright with `python tests/workspace.py`. Excel import scans all sheets. The Ready list includes all matching case sheets, including historical sheets. To omit one, filter by sheet and choose Exclude matching. Filters alone do not restrict the import. Correct flagged cases in Review, then choose Add to ready. Pending corrections stay in memory until the app closes or you switch workbooks. Imported cases persist. IDs are unique within a customer. Review dates before use. The importer does not read contract summaries, separate CR estimation sheets, or specialised project columns. Contract balances use case opening dates and all logged hours. Do not rely on these estimates for billing.
