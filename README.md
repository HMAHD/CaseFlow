# CaseFlow

**From a workbook full of support cases to a Friday review you can revisit.**

CaseFlow is a desktop workspace for the person who tracks support requests across customers. Import an Excel workbook, follow up on cases throughout the week, then save the decisions and numbers from Friday’s meeting.

[**Download v0.6.0**](https://github.com/HMAHD/CaseFlow/releases/tag/v0.6.0) · [Import guide](docs/guide.md#import-a-workbook) · [Friday review](docs/guide.md#run-the-friday-meeting) · [Roadmap](docs/roadmap.md)

![CaseFlow overview with status counts, open cases by customer, the Friday summary and cases needing attention](docs/images/dashboard.png)

## Get the desktop preview

| Platform | Download | Install |
| --- | --- | --- |
| macOS · Intel and Apple Silicon | [Universal DMG](https://github.com/HMAHD/CaseFlow/releases/download/v0.6.0/CaseFlow-0.6.0-macOS-universal.dmg) | Open the disk image and drag CaseFlow to Applications. |
| Windows · x64 | [Setup EXE](https://github.com/HMAHD/CaseFlow/releases/download/v0.6.0/CaseFlow_0.6.0_x64-setup.exe) | Run the installer and follow the setup prompts. |

The Mac preview is ad hoc signed without Apple notarization. The Windows installer is unsigned. [SHA-256 checksums](https://github.com/HMAHD/CaseFlow/releases/download/v0.6.0/SHA256SUMS.txt) are available for both downloads.

> [!IMPORTANT]
> **Use sample data for this preview.** Imported cases join the demo workspace on this device. CaseFlow can save a separate Excel copy. The original workbook and SharePoint remain unchanged.

## Try one week in CaseFlow

1. **Find a case.** Open the dashboard and click a customer bar to see that customer’s open cases.
2. **Record progress.** Open a case, choose an owner, enter a due date and add the next action. Save the change and check its history.
3. **Prepare the meeting.** Open **Friday review**, check outstanding work and write down decisions. Choose **Save snapshot**.
4. **Check the record.** Change a live case, then open the saved review in **Archive**. The earlier status stays intact. Use **Print / Save PDF** to share the report.

## Protect your work

Use **Backup & restore** before importing. The desktop app retains ten previous saves. Export a separate JSON backup for device loss or transfer. [Backup and restore guide](docs/guide.md#back-up-and-restore)

## Bring in a workbook

Choose **Import Excel** once. CaseFlow scans every worksheet and separates valid cases from rows that need a decision. You can [adjust column mapping](docs/guide.md#check-column-mapping), fix a missing priority, review a duplicate ID or exclude a historical sheet without editing the original file.

![Import review showing a duplicate case ID and an unknown status with individual Fix and Exclude actions](docs/images/review.png)

**Filters change what you see.** The import button saves every ready case across all sheets. Use **Exclude matching** to leave a group out.

## Compare before saving

Choose **Excel copy** and open the latest workbook. Check the Excel and CaseFlow values side by side. Select the changes to include, then save under a fresh filename. [How conflicts and protected cells work](docs/guide.md#save-an-excel-copy)

![Review of case edits, an owner conflict and a protected formula](docs/images/compare.png)

## Documentation

| Guide | What it covers |
| --- | --- |
| [Using CaseFlow](docs/guide.md) | Workbook columns, corrections, customer hours, change requests and Friday reports |
| [Architecture and data](docs/architecture.md) | Desktop storage, case identity, snapshots and the proposed SharePoint workflow |
| [Build, test and release](docs/development.md) | Local setup, smoke tests, packaging and release checks |
| [Product roadmap](docs/roadmap.md) | Planned features, open decisions and the single-user licensing proposal |
| [Version history](https://github.com/HMAHD/CaseFlow/blob/v0.6.0/CHANGELOG.md) | Changes through v0.6.0 |

These guides describe the [v0.6.0 preview source](https://github.com/HMAHD/CaseFlow/tree/v0.6.0). The default branch may contain an earlier application build.

## Report a problem

[Open an issue](https://github.com/HMAHD/CaseFlow/issues/new) with your operating system, CaseFlow version, steps to reproduce, and expected and actual results. This repository is public. Use invented customer names and case descriptions, and remove private details from screenshots.
