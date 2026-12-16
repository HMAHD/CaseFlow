# CaseFlow 1.0.1 operator guide

[Start](../README.md) · [Workbook updates](folder-sync.md) · [Activation and recovery](personal-edition.md)

## Install and activate

1. Save a backup before upgrading. Download the matching installer from [Releases](https://github.com/HMAHD/CaseFlow/releases) after publication. Compare its SHA-256 checksum with SHA256SUMS.txt. Windows PowerShell can run `Get-FileHash -Algorithm SHA256 .\CaseFlow-1.0.1-Windows-x64-Setup.exe`.
2. On Windows x64 run Setup as your regular account. WebView2 may need internet access. On Mac open the universal DMG and drag CaseFlow into Applications. Windows is unsigned and macOS is ad hoc signed. Follow approved installation procedures if the OS blocks installation.
3. Open CaseFlow. Give the issuer your device code and licensed name. Select **Licence file** and choose the signed device JSON. Verify your name and version under **Settings → About & licence**. An old portable identity file cannot activate a new installation.
4. A new workspace starts empty. On upgrade, unchanged built-in starter rows are removed from cases and Friday reports. Existing edited cases and imported rows are retained.

## Set up Excel & SharePoint

Choose **Set up Excel & SharePoint** after activation or open **Settings → Excel & SharePoint**. Follow the [OneDrive setup steps](folder-sync.md) and keep the [illustrated PDF](CaseFlow-1.0.0-User-Guide.pdf) handy. Sign in through OneDrive. Use the local synced path and verify the result in SharePoint.

| Settings page | Use it to |
|---|---|
| Excel & SharePoint | Connect, test, open or disconnect the workbook |
| OneDrive setup | Revisit any of the six Windows setup steps |
| Local update history | Look up recent file replacements and backup paths |
| About & licence | Check version, licensed name, device code and contact details |

## Read the dashboard

![Practice data, unrelated to any company workbook](images/dashboard.png)

Open includes Pending, In progress, Waiting and On hold. Never add Open to these four counts. Completed and Cancelled are separate. The Completed tile covers all dates. The Friday card counts completed cases with a known finish date from Saturday through the snapshot cutoff.

Choose a card or a customer bar to drill into cases. Show all expands the first five customers. Needs attention includes open cases that are high priority, overdue or missing an owner. A case can meet multiple conditions. The sidebar toggle leaves icons with hover hints.

## Import a workbook

1. Get the latest approved XLSX. Start with a private disposable copy. Excel import reads the workbook without modifying it. Choose the file once and let the scan finish.
2. Expand the skipped sheet list. Check for missing case IDs and description headers. A sheet with no recognised case rows may be a summary. Investigate read errors before relying on totals.
3. Under **Check column mapping**, choose the worksheet. Select only the columns requiring overrides. Save sheet profile remembers these overrides for the same sheet name and layout. Load saved sheet profile fills the controls. Apply and recheck changes pending records, including earlier corrections to remapped fields.
4. **Ready** means the current checks passed. **Review** shows the first issue for each problem row. Choose Fix, check Original Excel values and use Add to ready. Enter ambiguous dates as YYYY-MM-DD after confirming the original. Avoid inventing dates, IDs, hours or statuses.
5. For repeated unknown statuses, priority problems or invalid effort, filter to one sheet and issue. Select one original value and its correction. Confirm the matching count across pages. Status and priority classification keeps the source label. Corrected effort may appear as an Excel change.
6. Exclude only records you intend to leave out. Restore in Excluded returns them to validation. **Import ready** commits all ready rows across filters. Unfinished rows remain on this device. Clear import review removes those pending corrections. A workspace backup excludes pending imports.
7. Check the customer counts and statuses. Reimporting an existing customer and ID can produce a duplicate. Use Excel copy to compare changes to previously imported rows.

## Keyboard shortcuts

Open **Shortcuts** in the sidebar. Use Command instead of Ctrl on Mac.

| Keys | Action |
|---|---|
| Ctrl + K | Reset filters and focus search in All cases |
| Ctrl + Enter | Create a new case from Overview, All cases or Change requests when outside an input |
| Ctrl + S | Save the open case using normal form validation |
| Ctrl + / | Open or close the shortcuts list |
| Esc | Close the dialog and confirm any discarded case edits |

## Daily case work

- **All cases** searches IDs, titles, customers, owners, notes and other fields. Combine customer, status and priority. Sort by column headings and navigate 50 records at a time. Save view stores one local filter and sort combination. Load saved view restores it. Reset filters starts over.
- **New case** assigns an ID. Enter a descriptive multiline title and the correct customer, then the owner, priority, status, dates and effort. Match the sheet name for new rows. Existing linked customers are read-only. Use the fixed Save case button. Cancel, X or Escape closes the editor and asks about changed values.
- Use **Corrective action** for work done, **Comments** for background and **Next action** for follow-up. Record effort in decimal hours. Expand Activity history to check edits. Completing a live case without a finish date uses today. Reopening preserves the prior finish in its transition record.
- **Customers** stores contact and contract details. Balance equals allocated plus carried hours less recorded effort for cases opened in the saved period. Verify missing dates, renewals and chargeability separately.
- **Change requests** lists CR and Change Request cases. Expand Estimated effort and enter hours for each applicable activity. Estimates and recorded hours serve different purposes.

## Update Excel

Save case writes the local workspace first. Start with **Excel copy → Compare workbook**. Check the source path, warnings, field differences and any append choices. App edits start selected. Excel-only values are protected. Confirm conflicts against the source owner. Check the selection across all filters. Save copy writes a separate workbook plus a desktop source backup. Open the output in Excel and check the affected rows, formulas and totals.

See [Windows workbook updates](folder-sync.md) before enabling local replacement. An update in a synced folder may be visible to colleagues.

## Friday meeting

1. Review high priorities, overdue cases and unassigned work. Confirm when cases finished. Missing finish dates are excluded from the weekly figure.
2. Choose Prepare review. Record notes, then Add action. Fill the case or topic, decision, owner and due date. Mark done after completion. Notes and actions remain local drafts until saved.
3. **Remove** immediately deletes an action from the draft. **Undo** restores it in place before leaving the editor. This does not edit earlier snapshots.
4. **View report** opens a read-only draft. **Back to draft** returns to editing. Export Excel, Dashboard PNG, Present dashboard and Print / Save PDF are available before saving. Use View report and tick Include full notes and weekly case list for a detailed print. Draft exports do not create an archive entry.
5. Save snapshot. A second save for the same week makes a new revision. Reopen the correct week and revision under Archive. The previous calendar Friday supplies the comparison. Unfinished actions carry into the next review.
6. Present dashboard displays the saved figures. Export Excel produces Summary, Actions and Cases sheets. Cases includes open work and completions for the period. Dashboard PNG exports the chart. Print / Save PDF defaults to the executive summary. Include full notes and weekly case list for detail.
7. Check the recipient and contents. None of these actions sends a message automatically.

## Protect and recover

Before bulk changes open Backup & restore. Enter a password of at least 12 characters to protect the portable JSON and store the password separately. Blank means unencrypted. Export backup. Keep it private. Before restoring, export the current state. Enter the matching password, choose the backup and check counts before Replace workspace. Drafts and unfinished imports are cleared. Desktop recovery points retain up to ten earlier saves on the same device.

## When something looks wrong

| Symptom | Next action |
|---|---|
| A case seems missing | Reset filters, check other pages and examine Review and Excluded |
| Completion totals differ | Check all-time versus weekly dates and undated historical completions |
| Excel update paused | Close Excel, check for a pending verification warning, compare the latest file and review changes |
| File changed or protected | Keep the local case, get the newest approved workbook and resolve the difference before retrying |
| Wrong device or activation failed | Verify the signed file and device code. Export a backup before changing computers |
| Restore fails | Check password and file type. Keep the current workspace and try an intact backup |
