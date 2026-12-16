# Windows workbook updates · 1.0.0

Use a disposable test workbook first. This feature modifies the selected file. It is intended for a SharePoint library already synced to Windows through OneDrive. CaseFlow cannot tell whether the selected file is in a synced folder. It does not sign in to Microsoft or poll the server.

1. Confirm that the organization permits local copies. Wait for OneDrive to finish, close Excel and export a workspace backup.
2. In **Excel copy**, select the latest local XLSX. Check the path, individual differences, unmatched cases and omitted fields. Use **Save copy** to test a separate workbook first.
3. On Windows only, expand **Update selected file in place**. Confirm the full path and selected changes. A synced folder can share this update with other people.
4. CaseFlow checks the original bytes and Excel lock marker, writes an unencrypted backup in the local app data **Workbook backups** directory and stages the verified workbook for replacement. If the source changed, compare again. If verification fails after replacement, inspect the workbook and recovery file before retrying.
5. A local write is not confirmation of cloud delivery. Wait for OneDrive and inspect SharePoint version history. Download a fresh copy directly from SharePoint. Under **Last local update**, choose the download to compare its SHA-256 digest. A match confirms only the supplied bytes. Recalculation, later edits or server processing may change the file.
6. For recovery, coordinate with other users before replacing any shared version. Keep copies private. Recovery files remain on disk until removed. Workspace exports include the last update paths and hash.

macOS retains the reviewed copy workflow. There is no direct Microsoft Graph connection. Preassigned IDs with a prefix and # followed by digits are preserved. Unsupported sheet layouts remain blocked.

## Optional automatic replacement

After Compare workbook on Windows, open Automatic updates · Windows. Confirm the exact path, review the differences and test a separate copy first. Choose Enable automatic updates only if you are the sole editor. This setting persists across restarts. Each eligible existing linked case save checks the approved file digest and revalidates the changes. New rows still need manual approval. External changes, conflicting edits, unsupported fields, an outstanding write marker or a failed write can pause updates.

Use Disconnect in Excel copy to turn it off. Selecting a workbook again, restoring a workspace or making a reviewed in-place update clears the connection. If interrupted, choose Verify previous write on the original file and compare again. Review the local recovery copy before making another change. Check OneDrive and SharePoint separately.
