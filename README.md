# CaseFlow · Personal Edition

Friday review now offers View report, Excel, PNG, presentation and PDF controls before saving. Remove an action immediately and use Undo to bring it back. Save snapshot keeps a separate archived revision.

Open **Shortcuts** for keyboard commands. Use Ctrl + K to find a case and Ctrl + S to save the open case (Command on Mac). Per-case Excel indicators show pending edits, separate copies and local writes. Verify cloud delivery in SharePoint.

Track support cases and change requests throughout the week, then turn Friday’s decisions into an archived report.

**Version 1.0.1** · Windows x64 and universal macOS · React, TypeScript, Rust, Tauri and SQLite

[Releases](https://github.com/HMAHD/CaseFlow/releases) · [Operator guide](docs/guide.md) · [Activation](docs/personal-edition.md) · [Release notes](docs/release-notes.md) · [Build checks](https://github.com/HMAHD/CaseFlow/actions)

![Overview with fictional practice data](docs/images/dashboard.png)

## Start here

**[CaseFlow-1.0.0-User-Guide.pdf](docs/CaseFlow-1.0.0-User-Guide.pdf)** · Illustrated walkthrough with practice data.

On Windows go to **Settings → Excel & SharePoint** for the guided [OneDrive setup and verification steps](docs/folder-sync.md). Test connection compares the local file. Confirm delivery in SharePoint before the meeting.

1. Choose **CaseFlow-1.0.1-Windows-x64-Setup.exe** or **CaseFlow-1.0.1-macOS-universal.dmg**. Confirm the version and checksums. A source archive cannot install the application.
2. Export your existing workspace before upgrading. Use the same computer and operating-system account. Obtain a signed device licence from the issuer.
3. Start with a disposable workbook. Review the sheet mappings, skipped rows and counts before committing an import.
4. Try the complete Friday workflow. Save a snapshot and reopen it in Archive before sharing a report.

## What you can do

| Workspace | Tasks |
|---|---|
| Overview and All cases | Drill into workloads, search and sort, save a view, edit cases and track status changes |
| Customers and Change requests | Record contacts, estimate contract balances and plan effort |
| Excel import | Scan the workbook, correct filtered rows, save sheet profiles and resume unfinished reviews |
| Excel copy | Compare field changes, preserve protected cells, save a new copy or opt into guarded Windows replacement |
| Friday review and Archive | Record actions, carry forward unfinished work and export PDF through Print, XLSX or PNG |
| Backup & restore | Export a portable backup with optional password protection or recover a recent desktop revision |

## Operational limits

One named operator uses one local workspace. Windows automatic updates start disabled. Only eligible edits to existing linked cases can replace the approved local XLSX. Review new rows, conflicts and unmapped fields separately. OneDrive manages cloud delivery. Verify the SharePoint version independently. There is no direct Microsoft Graph connection or multi-user reconciliation.

The database, local recovery files, drafts and reports can contain sensitive records. Use approved storage. Do not upload company workbooks, licences, signing keys, case screenshots or backups to public issues.

## Documentation

- [Daily use and troubleshooting](docs/guide.md)
- [Windows workbook connection](docs/folder-sync.md)
- [Architecture and data boundaries](docs/architecture.md)
- [Build, tests and publication](docs/development.md)
- [Release checks](docs/release-checks.md) · [Remaining work](docs/roadmap.md) · [Change history](CHANGELOG.md)

Developed by AIAPP.lk. For another device or organisation, use **Settings → Request a Quotation**.
