# CaseFlow 1.0.1 · Personal Edition

Upgrade under the same account after exporting a backup. This patch removes unchanged built-in starter rows from live cases, archived case lists and restored workspaces. It preserves edited records, meeting notes and actions. Excel files and previously exported backups are untouched.

Friday review now offers View report, Excel, PNG, presentation and PDF controls before saving. Remove an action immediately and use Undo to bring it back. Save snapshot keeps a separate archived revision.

Open **Shortcuts** for keyboard commands. Use Ctrl + K to find a case and Ctrl + S to save the open case (Command on Mac). Per-case Excel indicators show pending edits, separate copies and local writes. Verify cloud delivery in SharePoint.

Use **Settings → OneDrive setup** for the six-step walkthrough. **Excel & SharePoint** tests the approved local file. Confirm cloud delivery in SharePoint. **Local update history** lists recent replacements and recovery paths. Find your licence under **About & licence**.

[Illustrated practice guide](https://github.com/HMAHD/CaseFlow/blob/main/docs/CaseFlow-1.0.0-User-Guide.pdf)

Windows users should download **CaseFlow-1.0.1-Windows-x64-Setup.exe**. Mac users should choose the universal DMG for Intel and Apple Silicon. Verify the download against SHA256SUMS.txt. The Windows installer is unsigned. The Mac application is ad hoc signed and has no Apple notarization. Follow your organisation’s software policy. The Windows WebView2 bootstrapper may need internet access.

Export a backup before upgrading. Install under the same account. You need a signed device licence. Portable preview identity files require reissue. Activation is offline. Backup export remains available when locked.

This release includes reviewed Excel imports, customer-specific mapping profiles, meeting actions, archived reports, Excel and PNG exports, printable summaries and optional password-protected workspace backups.

On Windows, automatic updates are off by default. Test on a disposable copy before enabling. Edits can replace the selected local XLSX and OneDrive may distribute changes. Never assume that a local update has reached SharePoint. Close Excel and check the cloud version separately. Other platforms use reviewed copies. Workbook recovery files and the local database remain unencrypted.

See [the operator guide](https://github.com/HMAHD/CaseFlow/blob/main/docs/guide.md) for the full workflow.
