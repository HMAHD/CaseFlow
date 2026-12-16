import React, { useState } from "react";
import type { Data } from "./app";
import { digest } from "./excel-copy";

const invoke = (window as any).__TAURI__?.core.invoke;
export function linkInfo() {
  try {
    const file = JSON.parse(localStorage.getItem("autoWorkbook") || "null");
    if (typeof file?.target === "string" && /^[a-f0-9]{64}$/.test(file.hash))
      return file as { target: string; hash: string };
  } catch {}
  return null;
}
export function connectionStatus(pending: number) {
  if (localStorage.getItem("writeIntent")) return "Verify previous write";
  if (
    localStorage.getItem("linkIssue") ||
    (localStorage.getItem("autoWorkbook") && !linkInfo())
  )
    return "Check workbook";
  if (pending)
    return pending + " pending · " + (linkInfo() ? "linked" : "offline edits");
  return linkInfo() ? "Workbook linked" : "Disconnected";
}
const steps = [
  [
    "Sign in to OneDrive",
    "On Windows open the OneDrive cloud in the taskbar. Check your work account in Settings → Account. Sign in there if needed. CaseFlow never asks for a Microsoft password.",
  ],
  [
    "Find the shared folder",
    "Open the SharePoint document library. If the folder already appears in File Explorer, use it. Otherwise choose Sync and allow OneDrive to open. Wait until OneDrive is up to date.",
  ],
  [
    "Prepare the workbook",
    "In File Explorer right-click the .xlsx and choose Always keep on this device. Check edit permission and close Excel. Practise on an approved separate file first. Keep a workspace backup.",
  ],
  [
    "Import and review",
    "If you already imported these cases, skip to the next step. Otherwise use Excel import, review flagged rows and finish importing. Return to Settings to continue.",
  ],
  [
    "Compare before connecting",
    "Select Connect workbook, then Compare workbook. Choose the same synced file, check matches and test Save copy. Only the sole editor should enable Automatic updates · Windows. Return here to test the link.",
  ],
  [
    "Verify delivery",
    "Use Test connection to compare local bytes. Edit one linked case on a test workbook, then wait for OneDrive. Check the changed cell and version history in SharePoint. A local match alone cannot confirm delivery.",
  ],
];
export function Connections({
  data,
  pending,
  go,
  refresh,
}: {
  data: Data;
  pending: number;
  go: (i: number) => void;
  refresh: () => void;
}) {
  const file = linkInfo();
  const [step, move] = useState(() =>
    steps[Number(localStorage.setupStep)] ? Number(localStorage.setupStep) : 0,
  );
  const [message, say] = useState("");
  const [busy, lock] = useState(false);
  function jump(i: number) {
    move(i);
    localStorage.setupStep = String(i);
  }
  async function check(action: "test" | "folder" | "open") {
    if (!file || busy) return;
    lock(true);
    say("Checking the local file…");
    try {
      if (action === "test") {
        const raw = await invoke("read_linked_workbook", {
          target: file.target,
        });
        const hash = await digest(new Uint8Array(raw));
        if (
          linkInfo()?.hash !== file.hash ||
          linkInfo()?.target !== file.target
        )
          return say("Link changed. Test again.");
        if (hash !== file.hash)
          throw Error("Workbook changed outside CaseFlow.");
        localStorage.removeItem("linkIssue");
        say(
          "Local file matches the approved version. SharePoint delivery is unverified.",
        );
      } else {
        await invoke("open_linked_location", {
          target: file.target,
          folder: action === "folder",
        });
        say(
          action === "folder"
            ? "Folder opened."
            : "Close Excel before saving case changes.",
        );
      }
    } catch (err) {
      if (
        action === "test" &&
        linkInfo()?.target === file.target &&
        linkInfo()?.hash === file.hash
      ) {
        localStorage.removeItem("autoWorkbook");
        localStorage.linkIssue = "1";
        say(
          "Updates paused. " +
            String(err) +
            " Close Excel, check OneDrive and compare again.",
        );
      } else say(String(err));
    } finally {
      lock(false);
      refresh();
    }
  }
  return (
    <section className="connection">
      <small>WORKBOOK SETTINGS</small>
      <h2>Excel &amp; SharePoint</h2>
      <p>
        CaseFlow saves locally. OneDrive handles delivery to SharePoint. Cloud
        status is unverified.
      </p>
      <div className="facts">
        <div>
          Windows automatic updates<b>{file ? "Enabled" : "Off"}</b>
        </div>
        <div>
          Cases awaiting review<b>{pending}</b>
        </div>
        <div>
          Last local write · all files<b>{data.receipt?.time || "None yet"}</b>
        </div>
      </div>
      {file && (
        <p>
          <b>Approved workbook</b>
          <br />
          {file.target}
          <br />
          Local backups are created before replacement. They are unencrypted.
        </p>
      )}
      {localStorage.writeIntent ? (
        <button onClick={() => go(8)}>
          Verify previous write in Excel copy
        </button>
      ) : file ? (
        <div className="controls">
          <button
            disabled={busy}
            className="primary"
            onClick={() => check("test")}
            title="Check for external changes without writing"
          >
            Test connection
          </button>
          <button disabled={busy} onClick={() => check("open")}>
            Open workbook
          </button>
          <button disabled={busy} onClick={() => check("folder")}>
            Open containing folder
          </button>
          <button
            disabled={busy}
            onClick={() => {
              localStorage.removeItem("autoWorkbook");
              localStorage.removeItem("linkIssue");
              say("Automatic updates off. OneDrive settings are unchanged.");
              refresh();
            }}
          >
            Disconnect
          </button>
        </div>
      ) : (
        <button className="primary" onClick={() => go(8)}>
          Connect workbook
        </button>
      )}
      <p role="status">
        {message ||
          (localStorage.linkIssue
            ? "Automatic updates paused. Compare the latest workbook to reconnect."
            : "")}
      </p>
      <details open={!file}>
        <summary>OneDrive setup · Windows</summary>
        <p>
          Step {step + 1} of 6 · <b>{steps[step][0]}</b>
        </p>
        <p>{steps[step][1]}</p>
        <div className="controls">
          {step > 0 && <button onClick={() => jump(step - 1)}>Back</button>}
          {step === 3 && (
            <button
              onClick={() => {
                jump(4);
                go(6);
              }}
            >
              Go to Excel import
            </button>
          )}
          {step === 4 && (
            <button
              onClick={() => {
                jump(5);
                go(8);
              }}
            >
              Compare in Excel copy
            </button>
          )}
          <button onClick={() => jump((step + 1) % steps.length)}>
            {step === 5 ? "Start again" : "Next step"}
          </button>
        </div>
      </details>
      <details>
        <summary>Local update history</summary>
        {!data.receipt && <p>No recorded workbook replacements.</p>}
        {[
          ...(data.receipt ? [data.receipt] : []),
          ...(data.previousWrites || []),
        ].map((r, i) => (
          <p key={i}>
            <b>{r.time}</b> · {r.name}
            <br />
            Backup · {r.backup}
          </p>
        ))}
        <button onClick={() => go(8)}>Review export queue</button>
      </details>
      <p>
        Mac and browser users can compare and save a separate copy. No automatic
        imports or conflict merging.
      </p>
    </section>
  );
}
