# CaseFlow 1.0.0 architecture

The desktop application bundles React and TypeScript with esbuild in Tauri 2. Rust handles licence verification, revision-checked SQLite writes, native file selection, backups and workbook replacement. The browser preview uses IndexedDB and separate browser preferences. Browser tests simulate desktop commands where needed.

## Storage

The app-local preview.sqlite filename is retained for upgrades. Workspace rows, queue, receipt, mappings, customer profiles and report revisions are stored in a versioned JSON payload. SQLite keeps ten prior payloads. Older databases receive a checked local SQLite copy before schema version 1. Activation is separate from portable backups. Drafts, saved view, recently used customers, workbook link, write marker and unfinished imports use local web storage or IndexedDB.

## Boundaries

Only the public verification key is distributed. A signed device licence covers the platform identity and account home. Offline activation cannot revoke a prior installation remotely. The browser preview is separate. Password-protected portable exports use PBKDF2-SHA256 and AES-256-GCM. Local SQLite, drafts, workbook backups, exported reports and downloaded files need separate access controls.

## Excel and reporting

Workbook comparison uses the linked source identity and original cell values. Copy generation checks protected cells, reparses written fields and verifies archive entries. The Windows path checks locks and original bytes, verifies a recovery copy, stages output and checks the replacement. SQLite and file writes are separate operations. An interrupted write requires reconciliation through the warning in Excel copy. The final filesystem check cannot exclude every concurrent change. Use a single editor.

Weekly reports store a cutoff, case snapshot, notes, actions and comparison metrics. Existing archives remain unchanged. Reopening metrics depend on recorded transitions. Local backups and reports can grow over time.


## Interaction and workbook state

- `navigation.ts` owns the workspace and settings page names. `shortcuts.tsx` defines the keyboard command list, descriptions and dialog guards. Mouse and keyboard use the same case editor and submit validation.
- `workbook-state.ts` validates saved links and interrupted-write records, checks whether the approved workbook is still current and derives indicators from the queue. A copy or browser download cannot mark a local replacement as complete.
- `excel-copy.tsx` handles comparison, XLSX generation and verified writes. `connections.tsx` tests the approved file and shows history. A failed operation must only pause its original link. Local success never confirms OneDrive delivery.
