# Changelog

## 1.0.1 — Clean workspace

- Friday review now offers View report, Excel, PNG, presentation and PDF controls before saving. Remove an action immediately and use Undo to bring it back. Save snapshot keeps a separate archived revision.
- Remove the built-in case list and review banner. New desktop and browser workspaces start empty.
- Remove exact unchanged starter records during upgrade and backup preview. Retain edited and imported cases, notes and actions. Discard outdated comparison counts affected by cleanup.

## 1.0.0 — Personal Edition

- Open **Shortcuts** for keyboard commands. Use Ctrl + K to find a case and Ctrl + S to save the open case (Command on Mac). Per-case Excel indicators show pending edits, separate copies and local writes. Verify cloud delivery in SharePoint.

- Split Settings into Excel & SharePoint, OneDrive setup, Local update history and About & licence. Check the linked file without writing and find the last ten local replacements.
- Protect navigation during workbook operations and handle damaged write records. Run desktop checks on code PRs and explicit release builds.
- Add optional automatic replacement on Windows for eligible edits to linked cases. A changed workbook or a protected, incomplete or conflicting edit pauses the connection for review. New cases require explicit approval. Local writes do not confirm cloud delivery.
- Ship a versioned, current-user x64 Setup executable with a WebView2 bootstrapper and a universal macOS DMG. The Windows job checks installation and processor architecture.
- See the [user guide](docs/guide.md) and [release notes](docs/release-notes.md).

## 0.9.4 — Personal Edition preview

- Require an offline signed device licence in the desktop app. Earlier personal identity files require reissue. Backup export remains available before activation.
- Verify a local SQLite copy before upgrading older workspaces. Support optional AES-GCM protection of portable backups.
- See [activation, recovery and reporting instructions](docs/personal-edition.md).

## 0.9.3 — Friday reporting

- Assign meeting actions and dates. Save immutable revisions and carry open items into the next meeting. Compare open totals with the previous Friday and count recorded reopenings.
- Present an archived dashboard or export PNG, a three-sheet Excel report and summary or detailed print views.

## 0.9.2 — Workbook and case list preview

- Save field overrides in workspace backups. Reload them for matching sheet names and column layouts, then apply and recheck.
- In Review, pick a worksheet and an unknown status, priority or effort issue. Correct one matching original value at a time across filtered pages. Status and priority classifications keep original Excel labels. Check effort replacements in Excel copy.
- Keep partially mapped edits pending when an edited field has no destination.
- Sort All cases, filter priority, save a local view and browse 50 rows at a time. Overview initially shows eight attention items.

## 0.9.1 — Integrity preview

- Start empty and review matching legacy examples before removal. Review existing reports separately.
- Preserve transition dates, flag historical completions without a known date and freeze the report cutoff. Print a one-page summary by default.
- Recover unfinished imports and meeting notes locally. Browser saves now use IndexedDB. Retain a separate workspace backup.
- Check interrupted local Excel writes before retrying. Close Windows file handles before committing a replacement.
- See [release checks](docs/release-checks.md) for outstanding work.

## 0.9.0 — Proposed preview

- Collapse the sidebar and review five recent customers or expand the full list without stretching Friday review. Session activity takes precedence over workbook dates.
- Edit multiline case details and correct imports with the action buttons always visible.
- Open Settings → About to verify a personal licence offline or request an organisation quotation through WhatsApp. The signed file identifies its holder on this installation. Preview access remains available and the file is portable. Keep it private and retain a separate copy for reinstalls.

## 0.8.0 — Proposed preview

- Add an opt-in Windows update for a selected local XLSX in a OneDrive-synced library. Verify source bytes, preserve a recovery file and record the output digest.
- Check a separately downloaded workbook against the last local update. Cloud delivery remains unverified by the app.
- Keep consecutive reserved case IDs intact when appending to supported sheets.
## 0.7.0 — Proposed preview

- Opt in to appending new app-created cases on supported same-name customer sheets. Copy styles, translate simple row formulas and extend eligible local totals and filter ranges. Complex layouts and occupied rows require review.
- Desktop remembers the last workbook location, checks for external changes and creates an unencrypted .source.xlsx sibling before saving the reviewed copy.
- Reuse compatible imported mappings. Track local export attempts separately from SharePoint.
- Show queued work in navigation and highlight outstanding work in weekly reports.
## 0.6.0 — Preview

- Compare existing Excel case cells against local edits and original import values.
- Review conflicts and protect formulas, merged cells and external-only changes.
- Export selected edits to a verified new XLSX file. No row insertion or SharePoint write-back.

## 0.5.0 — Preview

- Remap columns on individual case sheets and compare corrections with the original row.
- Review ambiguous dates and distinguish on-hold, cancelled and completed work.
- Preview and restore ten earlier desktop saves. Export and validate portable JSON backups.

## 0.4.0 — Preview

- Scan an entire Excel workbook and correct flagged rows before import.
- Separate duplicate IDs by customer and filter issues by source sheet or reason.
- Add dashboard shortcuts, tooltips and reversible bulk exclusions.

## 0.3.0 — Preview

- Publish verified universal macOS disk images and Windows installers together.
- Add customer profiles, estimated contract balances, change request estimates and case history.
- Preview customer worksheets and append validated cases without changing Excel.

## 0.2.0 — Preview

- Save the desktop workspace in SQLite and reject stale changes.
- Filter by customer and review overdue, high-priority and unassigned cases.
- Record due dates and effort hours in the case editor.

## 0.1.0 — Preview

- Browse sample cases, filter by status and edit case details.
- Review weekly completions and carry-forward cases.
- Archive snapshots with meeting notes and print them to PDF.
- Add the Tauri desktop shell and Windows NSIS build workflow.

This preview uses local browser storage. Excel, SharePoint, SQLite and licence enforcement are pending.
