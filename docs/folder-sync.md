# Windows folder update pilot

Use a disposable test workbook first. This feature modifies the selected file. It is intended for a SharePoint library already synced to Windows through OneDrive. CaseFlow cannot tell whether the selected file is in a synced folder. It does not sign in to Microsoft or poll the server.

1. Confirm that the organization permits local copies. Wait for OneDrive to finish, close Excel and export a workspace backup.
2. In **Excel copy**, select the latest local XLSX. Check the path, individual differences, unmatched cases and omitted fields. Use **Save copy** to test a separate workbook first.
3. On Windows only, expand **Update selected file in place**. Confirm the full path and selected changes. A synced folder can share this update with other people.
4. CaseFlow checks the original bytes and Excel lock marker, writes an unencrypted backup in the local app data **Workbook backups** directory and stages the verified workbook for replacement. If the source changed, compare again. If verification fails after replacement, inspect the workbook and recovery file before retrying.
5. A local write is not confirmation of cloud delivery. Wait for OneDrive and inspect SharePoint version history. Download a fresh copy directly from SharePoint. Under **Last local update**, choose the download to compare its SHA-256 digest. A match confirms only the supplied bytes. Recalculation, later edits or server processing may change the file.
6. For recovery, coordinate with other users before replacing any shared version. Keep copies private. Recovery files remain on disk until removed. Workspace exports include the last update paths and hash.

macOS retains the reviewed copy workflow. There is no unattended write-back or direct Microsoft Graph connection. Preassigned IDs with a prefix and # followed by digits are preserved. Unsupported sheet layouts remain blocked.
