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
- If a status such as Cancelled has no accurate equivalent, exclude the row and keep the original record. Do not mark cancelled work as completed.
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
