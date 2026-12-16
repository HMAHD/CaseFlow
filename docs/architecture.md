# Architecture and data

[Home](../README.md) · [Development](development.md) · [Roadmap](roadmap.md)

## Preview implementation

The Tauri 2 shell hosts a React and TypeScript interface. The Rust command layer owns desktop persistence. The standalone browser build has its own storage and cannot read desktop saves.

```mermaid
flowchart TD
  X[Local XLSX copy] --> S[Scan worksheets]
  S --> Q[Review and validate]
  Q -->|Import ready rows| UI[React workspace]
  UI -->|Desktop| R[Rust commands]
  R --> DB[(SQLite)]
  UI -->|Browser preview| B[Browser storage]
  UI --> F[Friday snapshot]
  F --> A[Archive]
  A --> P[System print dialog]
```

## Storage model

- **Desktop** uses a SQLite file named `preview.sqlite` in Tauri’s app-local data directory for `com.hmahd.caseflow`. The workspace table stores a JSON document and a revision counter. Profiles, cases, change estimates, activity history and reports live in the same document.
- **Startup** reads SQLite first. With no stored document, the app imports earlier preview data from the current WebView’s local storage when available. Otherwise it starts with sample cases.
- **Saving** checks the loaded revision before replacing the document. If another window saved first, copy unsaved edits, reopen and reconcile them. This guards against stale saves. The app has no multi-user merge service.
- **Browser preview** uses local storage for the current browser origin. Clearing it can erase the preview. Moving between browsers or machines does not copy data.
- **Desktop recovery** keeps the previous ten saved revisions in a separate table inside the same SQLite database. A trigger captures the prior payload in the write transaction. A restore is another revision-checked save. A lost or damaged database can also lose its recovery points. Keep an independent export.

## Import and reporting boundaries

The importer decompresses the workbook once. It reuses shared strings and styles and skips rows containing only empty formatting cells. Sparse row handling retains original row numbers. The reader adapter uses internal modules from a pinned package. Recheck it against sparse sheets, formula results, dates, duplicate IDs and header variants before upgrading that dependency.

Customer and case ID form the matching key. A case with the same display ID under another customer remains independent. The importer appends approved rows. It neither reconciles external edits nor writes to Excel.

The app stores each Friday snapshot with the selected period, saved time, notes and case rows. Live case edits create replacement records, so past snapshots retain their values. Each snapshot increases the size of the saved workspace. Large-scale use will need storage and performance testing.

## Reviewed XLSX copies

Each newly imported case stores a serialized source link inside its record. This includes the sheet, mapped headers, original values and normalized fields. These values are also part of backups. The comparison locates unique source records, compares fields and checks candidate cells against worksheet protection, merge ranges and formulas. Older records use customer and ID matching with explicit review.

For selected existing cells, the exporter patches worksheet XML and keeps the other package parts. It reopens the generated ZIP, compares the decompressed parts against the intended contents and rereads case values. The desktop save command creates a new file exclusively and reads the bytes back. This checks the file structure and selected values. Excel remains responsible for formula recalculation and workbook-specific business rules.

## Proposed Excel and SharePoint work

The intended first setup is a single operator using Excel Desktop on Windows and an approved SharePoint workbook. Confirm that the workbook is available through a locally synced folder before selecting an integration method. The Mac preview supports local import and separate workbook copies. Windows-specific automation would need a separate Mac strategy.

1. Map case fields by customer sheet and validate identifiers, layout, dates and formulas on an approved copy.
2. Queue changes locally with a record of the workbook version last read. Detect locks and outside edits before writing.
3. Keep a recoverable copy. Update only mapped cells and preserve unrelated formatting, formulas, hidden sheets and historical rows.
4. Reopen the result and check values, formula references, totals and workbook structure. Exercise failure recovery.
5. Show local save, upload pending, server confirmation, conflicts and failures separately. A successful Excel save alone cannot confirm SharePoint delivery.

Keep credentials, customer workbooks, databases, private signing keys and diagnostic data with real case text out of this public repository.
