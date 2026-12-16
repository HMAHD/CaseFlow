# Using CaseFlow

[Home](../README.md) · [Data and storage](architecture.md) · [Roadmap](roadmap.md)

## Import a workbook

Start with a synthetic XLSX file. Select **Import Excel** on Overview, then **Choose Excel file**. A single selection scans every sheet. The summary above the lists identifies unreadable sheets and sheets without case rows.

A supported sheet has a **Case ID** header and a **Support Request Description** or **Short Description** header on the same row. The header can follow a contract summary. Customer defaults to the worksheet name when the Customer column is blank. Check this carefully on historical sheets.

| Case ID | Customer | Short Description | Status | Priority | Effort (hrs) |
| --- | --- | --- | --- | --- | --- |
| EX-01 | Atlas Foods | Confirm invoice layout | In Progress | High | 1.5 |
| EX-01 | Oak Studio | Review access list | Awaiting Feedback | Medium | 0 |
| EX-02 | Oak Studio | Update tax report | New | | 2 |

The first two rows can coexist because they belong to different customers. The third goes to **Review** until you select a priority.

### Decide what to keep

| List | What to do |
| --- | --- |
| Ready | Verify customer, case ID and hours. Use **Edit** to correct a mapped field. |
| Review | Filter by issue, sheet or search term. Select **Fix**, correct the details and choose **Add to ready**. The editor shows the next unresolved issue if several fields need work. |
| Excluded | Restore an individual row or a matching group. Restored rows are validated again. |

**To leave out an old sheet**, filter Ready to that sheet, check the matching count, then select **Exclude matching**. The action includes matches beyond the visible page. Check Review for that sheet too. Clear the filters and verify the final count.

Choose **Import … ready**. This appends the entire Ready list. You may import valid cases first and continue resolving Review items afterward. The unfinished queue survives switching pages in the app, but closing the app, reloading or replacing the workbook discards it.

### Understand validation

- A case needs an ID, description, customer, recognized status and High, Medium or Low priority. Effort may be blank or a nonnegative decimal such as 1.5.
- Matching customer and ID values are compared without case differences or surrounding spaces. Reimporting an existing case flags a duplicate. It does not update that case. Exclude a repeat unless it genuinely represents distinct work.
- New, Not Started and Pending Quote map to Pending. Analysis, UAT and testing stages map to In progress. Awaiting Feedback and completed cases awaiting confirmation map to Waiting. Completed, Closed and Done map to Completed.
- On hold stays open. Cancelled is counted separately and excluded from open work and completions. Unknown statuses remain in Review.
- Check imported dates and customer names. The importer does not transfer separate contract summaries, standalone estimation worksheets or every specialized project column.

## Work through the day

**Needs attention** lists open cases that are high priority, overdue or unassigned. A case due today becomes overdue tomorrow if still open. Hover over the question mark or focus it with the keyboard for the rule.

Open a row to update ownership, next action, dates, status and hours. Save before moving on. Use **Activity history** to review recorded edits. History starts with creation or import.

Under **Customers**, save a contract period, allocated hours and carry-forward hours. Remaining hours equal allocation plus carry-forward minus recorded effort for cases opened in the period. A dated contract can exclude cases with missing opening dates. This estimate counts all recorded effort, including work that may be nonbillable. Verify billing separately.

Under **Change requests**, create a request and expand **Estimated effort**. Enter hours for the ten activities from requirements through walkthrough. Record actual effort separately. Changing an estimate does not consume contract hours.

## Run the Friday meeting

1. Open **Friday review**. The reporting window runs from Saturday through Friday using the local calendar. Reopen the app if it was running across the weekly boundary.
2. Check open work and cases currently completed with a completion date in the window. The dashboard Completed card covers all dates. An imported completion without a finished date cannot appear in the weekly completion count.
3. Write decisions in the meeting notes. A useful pattern is “EX-01 — Maya to confirm invoice layout by Monday.” Draft notes are temporary.
4. Select **Save snapshot**. In **Archive**, open the saved entry and use **Print / Save PDF**. Choose a PDF destination in the system print dialog if available.

A reopened case leaves the live completion count. Saved reviews still show what was recorded at the meeting. Save another snapshot for a correction.

## Check column mapping

After scanning, open **Check column mapping** and select a customer worksheet. For example, if a sheet labels the person handling the case “Consultant”, choose that column under **Owner**. Pick **Apply and recheck**. Review the affected count before confirming.

- Overrides apply to pending rows on that sheet, including excluded rows. They replace earlier corrections in the selected fields. Empty source cells clear mapped values.
- Leave unrelated fields on **Keep current value**. Use **Fix → Original Excel values** to compare a flagged case with its source.
- Mapping is per import. It requires a recognized case sheet and does not update previously imported records or Excel.
- Numeric Excel dates in the supported range use the workbook’s calendar. For an ambiguous date such as 04/05/2026, confirm the intended date and enter YYYY-MM-DD. A range is not a single date. Verify the correct date before import.
- Completed work without a known finish date stays out of the weekly completion count. Editing its notes preserves the missing date. Enter a verified finished date in the case editor to include it in the correct week.

## Back up and restore

**Before a large import**, open **Backup & restore** and choose **Export backup**. Choose a fresh filename and save the JSON in a private, approved location separate from the application. The export includes all saved cases, activity history, customer profiles and archived reviews. It excludes original workbooks, unsaved notes, import queues and previous recovery points.

**To recover an earlier save**, open **Backup & restore** in the desktop app. Preview a revision by its UTC time and revision number. Up to ten prior saves are kept on the same device. If the device or database is lost, use an exported file instead.

**To restore a file**, select the JSON backup. CaseFlow checks the format, payload checksum and structure. Check the case, customer profile and report counts. Select **Cancel** to leave your workspace alone, or **Replace workspace** to restore everything together. Pending import corrections and draft meeting notes will be cleared. Check a familiar case and an archived report afterward.

A backup contains unencrypted business information. A checksum helps detect accidental changes but cannot prove who created a file. Only load trusted backups. The browser preview supports files but has no automatic desktop recovery points.

## Save an Excel copy

1. Back up your workspace. For the most reliable comparison, use cases imported with v0.6 or later. A new import records the values that were in Excel at import time.
2. Save your case edits in CaseFlow. Save any changes in Excel and make sure you have the latest local workbook copy. Select **Excel copy → Compare workbook** and choose that XLSX file.
3. Expand the unmatched list. Confirm the workbook, customer names and IDs. Newly created cases without a matching Excel row and fields with missing columns cannot be inserted in this preview.
4. Review differences. Each line shows the worksheet, cell address, case ID, field and both values. A checked line will use the CaseFlow value, even if it is blank.
5. Check the count on **Save copy**. A filter only changes visible rows. Use **Clear selection** to start over or **Select app edits only** to reset the selection.
6. Choose a new filename in a separate test folder. Open the saved copy in Excel, allow recalculation and check totals, dates and status dropdowns before sharing it.

| Decision | Meaning | What to do |
| --- | --- | --- |
| App edit | The field changed in CaseFlow since import. | Selected initially. Clear it to keep Excel’s value. |
| Conflict | Both sides changed the same field. | Keep Excel by default. Select the row only if the app value should win. |
| Unverified | No saved import baseline, such as a case from an older preview. | Verify the exact row before selecting. Do not assume a blank field in CaseFlow should erase an Excel value. |
| Excel only | An external edit was detected without a local change. | The copy keeps the external value. CaseFlow does not import it automatically. |
| Protected | A target is a formula, merged range, protected sheet, special cell, missing physical cell or ambiguous mapping. | Review in Excel. The preview leaves that target alone. |

**Example.** If Excel and CaseFlow both change the owner, but only CaseFlow changes effort from one hour to two, the initial selection keeps Excel’s owner and applies two hours. Select the owner conflict to apply both CaseFlow values.

The comparison uses the original import as its reference. Saving a copy does not reset it, replace your source, insert rows, recalculate formulas or confirm any SharePoint upload. If you edited a field again after exporting a previous copy, review conflicts carefully. An Excel date field may be stored as ISO text when there is no numeric date to preserve. Signed and macro-enabled files are outside this preview.
