# Windows workbook updates · 1.0.0

## Connect a SharePoint folder on Windows

CaseFlow saves the workspace on this computer. For eligible changes it can also update one approved local XLSX. OneDrive sends the file to SharePoint. CaseFlow cannot see the server, authenticate a work account, detect whether a folder is synced or import other people's edits automatically.

1. **Check access.** Confirm your organisation permits local storage and backups. You need edit access and sole responsibility for the file to automate writes. Use an approved practice workbook first.
2. **Sign in once.** Open the OneDrive cloud in the Windows taskbar. Check the work address under Settings → Account. Sign in to OneDrive if needed. Never enter a Microsoft password in CaseFlow.
3. **Find the library.** Open SharePoint in a browser and go to the document library containing the workbook. If the folder is already in File Explorer, use it. Otherwise select **Sync** and allow Microsoft OneDrive to open. If Sync is unavailable, check with IT. Avoid adding a second shortcut to a folder already syncing.
4. **Make the file available.** In File Explorer, find the organisation folder and right-click the XLSX. Select **Always keep on this device**. A blue cloud means online only. A solid green circle with a white tick indicates a pinned file. Wait for circular arrows to clear. Resolve red crosses or paused sync before proceeding. A download in Downloads is an independent copy.
5. **Start in CaseFlow.** After activation choose **Set up Excel & SharePoint** in an empty workspace. Otherwise choose **Settings → Excel & SharePoint** or the status at the bottom of the sidebar. Select the **OneDrive setup** page. Next step remembers your place. Complete Excel import once per new workspace. If cases are already present, skip reimport.
6. **Link the workbook.** From **Settings → Excel & SharePoint**, choose **Connect workbook → Compare workbook**. Confirm the full path and matched cases. Try a separate **Save copy** first. Close Excel. Review differences before choosing **Automatic updates · Windows → Enable automatic updates**. Opening the comparison alone does not enable writes.
7. **Prove it works.** Return to Settings and choose **Test connection**. This reads the approved file and checks whether its contents have changed. It cannot prove write permission or cloud delivery. On the practice workbook change one linked case, save, then check **Local update history**. Wait for OneDrive to finish. Open SharePoint in your browser, verify the exact cell and check version history. For an optional file comparison use the instructions below.

### Daily checks and recovery

Read the label beneath a case ID in All cases. **Linked to Excel** describes a source link. **Excel update pending** means there is a local change for review. A separate copy or a download request leaves the original pending. Reverting mapped fields to the imported baseline clears that edit. **Excel updated locally · cloud unverified** records a local write only. Check the online workbook before the meeting.


- **Workbook linked** means automatic updates were enabled. **Disconnected** means there is no active link. Pending counts refer to local cases requiring review. They are independent of the OneDrive upload queue.
- **Open workbook** opens the associated application. Close it before editing in CaseFlow. **Open containing folder** locates the file. **Local update history** shows up to ten recorded replacements and their backup paths, including previous workbooks. Protect exported workspace files containing these paths.
- **Check workbook** means automatic updates need attention. A failed test pauses the link. Keep local edits, close Excel and compare the current file. If the path changed, use **Connect workbook** again. For **Verification needed**, choose **Verify previous write** and check the original file in Excel copy before reconnecting.
- **Unreadable workbook recovery record** means CaseFlow cannot establish which write completed. Preserve both versions, inspect the original file and local backups and check with the owner. **Clear damaged record** removes only the warning and disconnects automatic writes. Compare again before making changes.
- **Disconnect** stops automatic case writes. OneDrive continues syncing its folder. When offline or when someone else needs to edit, disconnect first, keep notes locally and compare again after OneDrive catches up. Do not overwrite a conflict copy.
- **Wrong update?** Disconnect, preserve the current versions, locate the recovery file in history and coordinate with the workbook owner before recovery. Restoring a CaseFlow workspace does not restore a SharePoint version.

[Microsoft OneDrive setup](https://support.microsoft.com/en-us/sharepoint/sync/sync-sharepoint-and-teams-files-with-your-computer) · [OneDrive icons](https://support.microsoft.com/en-us/office/what-do-the-onedrive-icons-mean-11143026-8000-44f8-aaa9-67c985aa49b3)

## Review and verify a local replacement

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
