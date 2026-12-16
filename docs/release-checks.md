# Release checks for CaseFlow 1.0

Keep stable publication on hold until outstanding checks have been addressed. Use synthetic fixtures in the public repository. Reconcile an approved workbook privately. Check the desktop installers on Windows with Excel and OneDrive, Intel macOS and Apple Silicon before sign-off.

## Integrity and recovery

- [x] CF-001 Start empty. Offer reviewed removal of unchanged example records. Existing archives and edited examples need manual review.
- [x] CF-002, CF-009–011 Track completion and reopening events, refresh calendar dates, distinguish missing historical dates, prevent erasing a known finish date and retain previous finish dates.
- [x] CF-003 Default to a one-page executive print with optional detailed notes and cases. Check native print scaling before distribution.
- [x] CF-008, CF-012–014 Skip unchanged case saves, confirm unsaved case and correction dismissal, store Friday drafts by week and recover unfinished import rows after reload.
- [x] CF-015 Keep linked customer identities read-only in the editor pending a supported relink workflow.
- [x] CF-017, CF-019–020 Number weekly revisions, remember recent customers locally and extend search.
- [x] CF-021, CF-023–025 Check entered case date order, freeze the snapshot cutoff, count failures and validate backup metadata.
- [ ] CF-006 Exercise interruptions before and after Windows replacement. Verify the persisted warning, compare the selected file, reconcile row baselines and recover a missing receipt. The current warning requires operator review.
- [ ] CF-007 Validate the IndexedDB transition and smaller snapshots under sustained use. Check migration and pre-upgrade backup on real devices. Exercise rollback and long-term retention. Browser storage and desktop SQLite have separate limits.
- [ ] Confirm Windows lock, changed source, backup and successful replacement tests pass on an NTFS runner and a disposable synced workbook. Exercise concurrent changes during replacement.
- [ ] Prove upgrade, backup, restore, disk-full and concurrent-window handling. Cover unsaved profile edits, interrupted case drafts and drafts from prior weeks.

## Workbook and operator workflows

- [ ] CF-004, CF-016 Reconcile each worksheet and field. Distinguish unmapped changes, saved copies, local updates and verified cloud delivery. Exercise the guarded Windows connection and verify delivery manually. Unattended retries and inbound changes remain future work.
- [ ] Keep original detailed statuses, custom columns, formatting, formulas and IDs. Provide reusable mapping profiles, bulk corrections, validation for all issues at once, duplicate merge and explicit relinking.
- [ ] CF-018, CF-022 Unify customer identity safely, support reviewed rename and merge, add trash and restore with audit history.
- [ ] Test supported contract dates, chargeable effort, carry-forward, expiry and change estimates against approved examples.
- [ ] Cover saved filters, large-table performance, sorting, resizing, pagination, inline and bulk actions, keyboard access, case ageing, reminders, shortcuts, settings and responsive forms.

## Meetings and management

- [ ] Verify archived reports on both desktop platforms, including large fonts, long notes and multi-page detail. Keep undated historical completions separate.
- [x] Add weekly comparisons, structured decisions, owners, due dates, carry-forward, presentation and draft/final/revised workflow.
- [x] Add weekly Excel and dashboard image exports and run a synthetic two-Friday rehearsal.
- [ ] Check summary numbers and rehearse with the operator.

## Activation, privacy and distribution

- [x] CF-005 Implement offline device licensing, private issuance, restricted startup, encrypted portable backups and recovery export. See [Personal Edition](personal-edition.md).
- [ ] Test upgrade from the portable licence, device mismatch, account change, reissue and recovery on native Windows and macOS builds.
- [ ] Review source distribution, approved local data handling, encrypted backups, retention, safe diagnostics and signed update policy.
- [ ] Validate Windows signing, Apple notarization, installers, upgrade and removal behaviour. Confirm stable release metadata and onboarding documentation.
