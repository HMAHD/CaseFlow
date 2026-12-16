import { upgradeWorkspace } from "./workspace-upgrade";
import { protect, unlock } from "./protected";
import React, { useState, useEffect } from "react";
import type { Data } from "./app";
import { caseKey } from "./modules";

const format = "caseflow-workspace-v1";
const invoke = (window as any).__TAURI__?.core.invoke;
async function checksum(payload: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(payload),
  );
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
const strings = (values: unknown) =>
  Array.isArray(values) && values.every((v) => typeof v === "string");
const dictionary = (v: unknown) =>
  !!v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  strings(Object.values(v));
function validLink(raw: string) {
  try {
    const link = JSON.parse(raw);
    return (
      typeof link.sheet === "string" &&
      dictionary(link.columns) &&
      dictionary(link.initial) &&
      dictionary(link.raw)
    );
  } catch {
    return false;
  }
}
function checkRows(rows: any) {
  const seen = new Set();
  return (
    Array.isArray(rows) &&
    rows.every((t) => {
      if (
        !t ||
        !strings([
          t.id,
          t.customer,
          t.title,
          t.status,
          t.priority,
          t.owner,
          t.closed,
          t.note,
        ]) ||
        !t.id.trim() ||
        !t.customer.trim() ||
        ![
          "Pending",
          "Waiting",
          "In progress",
          "Completed",
          "Cancelled",
          "On hold",
        ].includes(t.status) ||
        !["High", "Medium", "Low"].includes(t.priority) ||
        (t.excelLink !== undefined && !validLink(t.excelLink)) ||
        seen.has(caseKey(t))
      )
        return false;
      seen.add(caseKey(t));
      return Object.entries(t).every(([key, value]) =>
        key === "transitions"
          ? Array.isArray(value) &&
            value.every(
              (e) =>
                e &&
                strings([
                  e.from,
                  e.to,
                  e.at,
                  e.date,
                  e.previousClosed,
                  e.closed,
                ]),
            )
          : ["estimate", "history"].includes(key)
            ? strings(value)
            : typeof value === "string",
      );
    })
  );
}
function validate(data: Data) {
  if (
    !data ||
    (data.mappings !== undefined &&
      (!data.mappings ||
        Array.isArray(data.mappings) ||
        typeof data.mappings !== "object" ||
        !Object.values(data.mappings).every(dictionary))) ||
    (data.queue !== undefined && !dictionary(data.queue)) ||
    (data.previousWrites !== undefined &&
      (!Array.isArray(data.previousWrites) ||
        data.previousWrites.length > 9 ||
        !data.previousWrites.every(
          (r) => r && strings([r.name, r.time, r.backup]),
        ))) ||
    (data.receipt !== undefined &&
      (!data.receipt ||
        !strings([
          data.receipt.hash,
          data.receipt.name,
          data.receipt.time,
          data.receipt.backup,
        ]) ||
        !/^[a-f0-9]{64}$/.test(data.receipt.hash))) ||
    !checkRows(data.rows) ||
    !Array.isArray(data.reports) ||
    !data.reports.every(
      (r) =>
        r &&
        [r.previous, r.reopened].every(
          (n) => n === undefined || (Number.isSafeInteger(n) && n >= 0),
        ) &&
        (r.actions === undefined ||
          (Array.isArray(r.actions) &&
            r.actions.every(
              (a) =>
                a &&
                strings([a.issue, a.decision, a.owner, a.due]) &&
                typeof a.done === "boolean",
            ))) &&
        (r.asOf === undefined || typeof r.asOf === "string") &&
        strings([r.date, r.start, r.time, r.notes]) &&
        checkRows(r.rows),
    ) ||
    (data.profiles !== undefined &&
      (!Array.isArray(data.profiles) ||
        !data.profiles.every(
          (p) =>
            p &&
            strings([p.name, p.contact, p.from, p.to, p.allocated, p.carry]),
        )))
  )
    throw Error("Invalid workspace. Nothing was restored.");
  return data;
}

export function Recovery({
  data,
  restore,
  busy,
  locked = false,
}: {
  data: Data;
  restore: (d: Data) => Promise<boolean>;
  busy: boolean;
  locked?: boolean;
}) {
  const [password, passwordSet] = useState("");
  const [points, list] = useState<[number, string][]>([]),
    [preview, show] = useState<{ data: Data; label: string } | null>(null),
    [message, msg] = useState(""),
    [working, lock] = useState(false);
  function refresh() {
    if (invoke && !locked)
      invoke("list_recovery")
        .then(list)
        .catch((e) => msg(String(e)));
  }
  useEffect(refresh, []);
  async function run(task: () => Promise<void>) {
    lock(true);
    msg("");
    show(null);
    try {
      await task();
    } catch (e) {
      msg(String(e));
    } finally {
      lock(false);
    }
  }
  async function download() {
    const payload = JSON.stringify(validate(data));
    const contents = await protect(
      JSON.stringify({
        format,
        created: new Date().toISOString(),
        payload,
        sha256: await checksum(payload),
      }),
      password,
    );
    if (invoke) {
      if (await invoke("export_backup", { payload: contents }))
        msg("Backup saved.");
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([contents], { type: "application/json" }),
    );
    link.download = "CaseFlow-backup.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  async function inspect(file: File) {
    const backup = await unlock(await file.text(), password);
    if (
      backup.format !== format ||
      typeof backup.payload !== "string" ||
      backup.sha256 !== (await checksum(backup.payload))
    )
      throw Error("Unknown or damaged backup. Nothing was restored.");
    show({
      label: file.name,
      data: await upgradeWorkspace(
        validate(JSON.parse(backup.payload)),
        caseKey,
      ),
    });
  }
  const disabled = busy || working;
  return (
    <>
      <section>
        <h2>Back up this workspace</h2>
        <p>
          {data.rows.length} cases · {data.profiles?.length || 0} profiles ·{" "}
          {data.reports.length} Friday reviews
        </p>
        <p>
          Keep backups in a private, approved location. It includes saved notes
          and history. Drafts, pending imports and Excel files are excluded.
        </p>
        <label>
          Backup password
          <input
            type="password"
            disabled={disabled}
            autoComplete="new-password"
            value={password}
            onChange={(ev) => passwordSet(ev.target.value)}
            placeholder="Optional · at least 12 characters"
          />
        </label>
        <p>
          {password
            ? "Keep this password safe. It cannot be recovered."
            : "Leaving this empty exports unencrypted JSON."}{" "}
          Enter the same password here before restoring an encrypted file.
        </p>
        <p role="status">{message}</p>
        <button
          disabled={disabled}
          className="primary"
          onClick={() => run(download)}
        >
          Export backup
        </button>
      </section>
      {!locked && (
        <section>
          <h2>Restore a workspace</h2>
          <input
            type="file"
            aria-label="Choose backup"
            accept=".json"
            disabled={disabled}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) run(() => inspect(f));
            }}
          />
          {preview && (
            <div className="picker">
              <div>
                <h2>{preview.label}</h2>
                <p>
                  {preview.data.rows.length} cases ·{" "}
                  {preview.data.profiles?.length || 0} profiles ·{" "}
                  {preview.data.reports.length} Friday reviews
                </p>
                <p>
                  Restoring replaces the entire workspace and clears draft notes
                  and pending imports. Export a copy first.
                </p>
              </div>
              <button disabled={disabled} onClick={() => show(null)}>
                Cancel
              </button>
              <button
                disabled={disabled}
                className="primary"
                onClick={async () => {
                  if (await restore(preview.data)) {
                    show(null);
                    refresh();
                    msg("Workspace restored.");
                  }
                }}
              >
                Replace workspace
              </button>
            </div>
          )}
          {invoke && (
            <>
              <h3>Automatic recovery points</h3>
              <p>
                The last ten previous saves on this device. These copies share
                the workspace database.
              </p>
              {!points.length && <p>No earlier saves yet.</p>}
              {points.map(([revision, date]) => (
                <p key={revision}>
                  <button
                    disabled={disabled}
                    onClick={() =>
                      run(async () =>
                        show({
                          label: "Revision " + revision,
                          data: await upgradeWorkspace(
                            validate(
                              JSON.parse(
                                await invoke("read_recovery", { revision }),
                              ),
                            ),
                            caseKey,
                          ),
                        }),
                      )
                    }
                  >
                    Preview revision {revision} · {date} UTC
                  </button>
                </p>
              ))}
            </>
          )}
        </section>
      )}
    </>
  );
}
