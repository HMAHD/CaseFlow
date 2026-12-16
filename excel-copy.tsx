import { append, batches, type Batch } from "./append";
import React, { useState } from "react";
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import { scanBook, type Entry, caseKey } from "./modules";
import type { Data, Ticket } from "./app";

const labels = {
  title: "Description",
  owner: "Owner",
  status: "Status",
  priority: "Priority",
  hours: "Hours",
  note: "Next action",
  opened: "Opened",
  due: "Due",
  closed: "Finished",
  assigned: "Assigned",
  advised: "Advised",
  kind: "Type",
  unit: "Business unit",
  openedBy: "Opened by",
  action: "Corrective action",
  comments: "Comments",
  opportunity: "Opportunity",
};
const dates = ["opened", "due", "closed", "assigned", "advised"];
type Link = {
  sheet: string;
  columns: Record<string, string>;
  initial: Record<string, string>;
  raw: Record<string, string>;
};
type Change = {
  key: string;
  path: string;
  addr: string;
  sheet: string;
  id: string;
  field: string;
  before: string;
  after: string;
  kind: string;
  epoch: boolean;
  blocked?: string;
};
type Plan = {
  additions: Batch[];
  file: File;
  bytes: Uint8Array;
  changes: Change[];
  warnings: string[];
  incomplete: Set<string>;
  matched: number;
  external: number;
};
const norm = (s: string) => s.trim().toLowerCase();
function letters(n: number) {
  let s = "";
  while (n > 0) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
const equal = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((v, i) => v === b[i]);
function xmlPart(bytes: Uint8Array) {
  const text = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  }).decode(bytes);
  if (!text.includes("<worksheet") || text.includes("<!DOCTYPE"))
    throw Error("Unsupported worksheet encoding or structure.");
  return text;
}
function inRange(addr: string, range: string) {
  const point = (s: string) => {
    const m = /^([A-Z]+)(\d+)$/.exec(s);
    if (!m) throw Error("Unsupported merged range");
    return [
      Array.from(m[1]).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0),
      +m[2],
    ];
  };
  const [first, last = first] = range.split(":"),
    a = point(first),
    b = point(last);
  return point(addr).every((v, i) => v >= a[i] && v <= b[i]);
}
const cellPattern = /<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g;
const address = (c: string) =>
  /^<c\b[^>]*?\br="([A-Z]+\d+)"/.exec(c)?.[1] || "";
function inspect(xml: string, changes: Change[]) {
  const refs = new Map(changes.map((c) => [c.addr, c]));
  const found = new Set<string>();
  const protectedSheet = /<sheetProtection\b/.test(xml);
  const ranges = Array.from(
    xml.matchAll(/<(?:mergeCell|f)\b[^>]*?\bref="([^"]+)"/g),
    (m) => m[1],
  );
  for (const [raw] of xml.matchAll(cellPattern)) {
    const ref = address(raw),
      c = refs.get(ref);
    if (!c) continue;
    if (found.has(ref) || /<f\b|<extLst\b|<r\b|\b(?:cm|vm)="|\bt="e"/.test(raw))
      c.blocked = "Formula or special cell";
    found.add(ref);
  }
  for (const c of changes) {
    if (protectedSheet) c.blocked = "Protected sheet";
    else if (!found.has(c.addr)) c.blocked = "No existing Excel cell";
    else if (ranges.some((r) => inRange(c.addr, r)))
      c.blocked = "Merged or formula range";
    else if (
      c.after.length > 32767 ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(c.after)
    )
      c.blocked = "Unsupported text";
    else if (
      dates.includes(c.field) &&
      c.after &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(c.after) ||
        !Number.isFinite(Date.parse(c.after)))
    )
      c.blocked = "Invalid date";
  }
}
function writeCell(raw: string, c: Change) {
  const open = raw
    .slice(0, raw.indexOf(">"))
    .replace(/\s+t="[^"]*"/, "")
    .replace(/\/$/, "");
  if (!c.after) return open + "/>";
  if (c.field === "hours") {
    if (!/^\d+(\.\d+)?$/.test(c.after)) throw Error("Invalid hours");
    return open + ' t="n"><v>' + c.after + "</v></c>";
  }
  if (
    dates.includes(c.field) &&
    /<v>[\d.]+<\/v>/.test(raw) &&
    !raw.includes('t="s"')
  ) {
    const days =
      (Date.parse(c.after + "T00:00:00Z") -
        (c.epoch ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30))) /
      86400000;
    return open + ' t="n"><v>' + days + "</v></c>";
  }
  const text = c.after
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r/g, "&#13;");
  return (
    open +
    ' t="inlineStr"><is><t xml:space="preserve">' +
    text +
    "</t></is></c>"
  );
}
function sheets(changes: Change[]) {
  const out = new Map<string, Change[]>();
  for (const c of changes) {
    if (!out.has(c.path)) out.set(c.path, []);
    out.get(c.path)!.push(c);
  }
  return out;
}
async function compare(
  file: File,
  data: Data,
  progress: (s: string) => void,
): Promise<Plan> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { all, other } = await scanBook(bytes.buffer, progress);
  if (!all.length) throw Error("No supported case sheets found.");
  const changes: Change[] = [],
    warnings = other.slice();
  const incomplete = new Set<string>();
  let matched = 0,
    external = 0;
  const used = new Set<Entry>();
  const index = new Map<string, Entry[]>();
  for (const e of all) {
    const k = caseKey(e.row);
    if (!index.has(k)) index.set(k, []);
    index.get(k)!.push(e);
  }
  for (const t of data.rows) {
    const base: Link | undefined = t.excelLink
      ? JSON.parse(t.excelLink)
      : undefined;
    const matches = base
      ? all.filter(
          (e) =>
            e.sheet === base.sheet &&
            norm(e.source[base.columns.id] || "") === norm(base.raw.id || "") &&
            (!base.columns.customer ||
              norm(e.source[base.columns.customer] || "") ===
                norm(base.raw.customer || "")),
        )
      : index.get(caseKey(t)) || [];
    if (
      matches.length !== 1 ||
      !t.id.trim() ||
      (base && !base.raw.id?.trim())
    ) {
      warnings.push(
        t.customer +
          " · " +
          t.id +
          " — " +
          (matches.length > 1 ? "ambiguous match" : "no unique source row"),
      );
      continue;
    }
    const e = matches[0];
    if (
      base &&
      (norm(t.id) !== norm(base.raw.id) ||
        norm(t.customer) !== norm(base.raw.customer || base.sheet))
    ) {
      warnings.push(t.id + " — ID or customer changed");
      continue;
    }
    if (used.has(e)) {
      warnings.push(t.id + " — repeated match");
      continue;
    }
    used.add(e);
    matched++;
    const cols = base?.columns || e.columns;
    for (const field of Object.keys(labels)) {
      const col = cols[field];
      const value = String(t[field] ?? "");
      const local = base && value !== (base.initial[field] || "");
      if (!col || !(col in e.source)) {
        if (local) incomplete.add(caseKey(t));
        if (local)
          warnings.push(
            t.id + " · " + labels[field] + " — column missing or moved",
          );
        continue;
      }
      const before = e.source[col],
        outside = base && before !== base.raw[field];
      const current =
        e.columns[field] === col ? String(e.row[field] ?? "") : before;
      if (
        value === before ||
        (value === current &&
          (value !== "" || before === "") &&
          (!outside || field !== "status"))
      )
        continue;
      if (base && !local && !outside) continue;
      if (base && !local && outside) external++;
      const addr = letters(parseInt(col, 10)) + e.line;
      const c: Change = {
        key: e.path + "#" + addr,
        path: e.path,
        addr,
        id: t.id,
        sheet: e.sheet,
        field,
        before,
        after: value,
        kind: !base
          ? "Unverified"
          : outside
            ? local
              ? "Conflict"
              : "Excel only"
            : "App edit",
        epoch: e.epoch1904,
      };
      if (c.kind === "Excel only") c.blocked = "Excel only · kept";
      if (
        Object.values(cols).filter((v) => v === col).length > 1 ||
        [e.columns.id, e.columns.customer].includes(col)
      )
        c.blocked = "Overlapping mapping";
      changes.push(c);
    }
  }
  for (const e of all)
    if (!used.has(e))
      warnings.push(
        e.sheet + " · " + (e.row.id || "row " + e.line) + " — workbook only",
      );
  progress("Checking cell types and formulas…");
  const archive = unzipSync(bytes);
  if (Object.keys(archive).some((p) => /vbaProject|_xmlsignatures/i.test(p)))
    throw Error("Signed or macro-enabled workbooks are unsupported.");
  for (const [path, list] of sheets(changes))
    inspect(xmlPart(archive[path]), list);
  const additions = batches(all, data.rows);
  for (const batch of additions)
    for (const t of batch.tickets) {
      const n = warnings.indexOf(
        t.customer + " · " + t.id + " — no unique source row",
      );
      if (n >= 0) warnings.splice(n, 1);
    }
  for (const batch of additions)
    if (!batch.blocked)
      try {
        append(xmlPart(archive[batch.path]), batch);
      } catch (err) {
        batch.blocked = String(err);
      }
  return {
    additions,
    bytes,
    file,
    changes,
    warnings,
    matched,
    external,
    incomplete,
  };
}
async function generate(
  plan: Plan,
  selected: Change[],
  additions: Batch[],
  progress: (s: string) => void,
) {
  if (
    (!selected.length && !additions.length) ||
    selected.some((c) => c.blocked)
  )
    throw Error("Choose eligible changes first.");
  if (!equal(plan.bytes, new Uint8Array(await plan.file.arrayBuffer())))
    throw Error("File changed. Compare again.");
  const archive = unzipSync(plan.bytes);
  for (const [path, changes] of sheets(selected)) {
    const map = new Map(changes.map((c) => [c.addr, c]));
    if (map.size !== changes.length) throw Error("Duplicate target cell.");
    const xml = xmlPart(archive[path]).replace(cellPattern, (raw) => {
      const ref = address(raw),
        c = map.get(ref);
      if (!c) return raw;
      map.delete(ref);
      return writeCell(raw, c);
    });
    if (map.size) throw Error("A target cell was not found.");
    archive[path] = strToU8(xml);
  }
  for (const batch of additions)
    archive[batch.path] = strToU8(append(xmlPart(archive[batch.path]), batch));
  if (additions.length) {
    const book = "xl/workbook.xml";
    const xml = strFromU8(archive[book]).replace(
      /<definedName\b[^>]*name="_xlnm\._FilterDatabase"[^>]*>[^<]+<\/definedName>/g,
      (raw) => {
        const name = raw
          .split(">")[1]
          .split("!")[0]
          .replace(/^'|'$/g, "")
          .replaceAll("''", "'")
          .replaceAll("&amp;", "&");
        const b = additions.find((t) => t.sheet === name);
        return b
          ? raw.replace(
              /(\$[A-Z]+\$)(\d+)<\//,
              (_, prefix, n) =>
                prefix + Math.max(+n, b.template + b.tickets.length) + "</",
            )
          : raw;
      },
    );
    archive[book] = strToU8(xml);
  }
  const out = zipSync(archive, { level: 3 });
  const reopened = unzipSync(out);
  if (
    Object.keys(reopened).length !== Object.keys(archive).length ||
    Object.keys(archive).some(
      (p) => !reopened[p] || !equal(archive[p], reopened[p]),
    )
  )
    throw Error("Workbook integrity check failed.");
  const { all } = await scanBook(out.buffer, (s) =>
    progress("Verifying · " + s),
  );
  const lookup = new Map(all.map((e) => [e.path + "#" + e.line, e]));
  for (const c of selected) {
    const e = lookup.get(c.path + "#" + c.addr.match(/\d+$/)![0]);
    const column =
      e &&
      Object.keys(e.source).find(
        (k) => letters(parseInt(k, 10)) === c.addr.replace(/\d+$/, ""),
      );
    const actual = column && e!.source[column];
    if (
      actual === undefined ||
      !(
        actual === c.after.trim() ||
        (c.field === "hours" && +actual === +c.after) ||
        (dates.includes(c.field) && e!.row[c.field] === c.after)
      )
    )
      throw Error("Verification failed at " + c.sheet + " " + c.addr);
  }
  for (const batch of additions)
    for (const [i, t] of batch.tickets.entries()) {
      const saved = lookup.get(batch.path + "#" + (batch.template + i + 1));
      if (!saved || caseKey(saved.row) !== caseKey(t))
        throw Error("New case verification failed: " + t.id);
      for (const [key, col] of Object.entries(batch.columns))
        if (t[key] && saved.source[col] !== String(t[key]).trim())
          throw Error("Check appended " + key + " for " + t.id);
    }
  return { bytes: out, verified: all };
}
export async function digest(bytes: Uint8Array) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
}
function packetFor(path: string, packet: Uint8Array) {
  const name = new TextEncoder().encode(path);
  const bytes = new Uint8Array(4 + name.length + packet.length);
  new DataView(bytes.buffer).setUint32(0, name.length, true);
  bytes.set(name, 4);
  bytes.set(packet, 4 + name.length);
  return bytes.buffer;
}
function refreshed(
  t: Ticket,
  verified: Entry[],
  selected: Change[],
  groups: Batch[],
) {
  const batch = groups.find((g) => g.tickets.includes(t));
  const link: Link | undefined = t.excelLink
    ? JSON.parse(t.excelLink)
    : undefined;
  const sheet = batch?.sheet || link?.sheet || t.customer;
  const match = verified.find(
    (e) => e.sheet === sheet && caseKey(e.row) === caseKey(t),
  );
  if (!match) return t;
  const cols = batch?.columns || link?.columns || match.columns;
  const edits = selected.filter(
    (c) =>
      c.sheet === sheet &&
      c.id === t.id &&
      c.addr.replace(/^[A-Z]+/, "") === String(match.line),
  );
  if (!batch && !edits.length) return t;
  const raw = { ...link?.raw },
    initial = { ...link?.initial };
  if (batch) for (const key of Object.keys(labels)) initial[key] = t[key] || "";
  for (const [key, col] of Object.entries(cols)) {
    if (!batch && link && !edits.some((c) => c.field === key)) continue;
    raw[key] = match.source[col];
    initial[key] =
      batch || edits.some((c) => c.field === key)
        ? t[key] || ""
        : match.row[key] || "";
  }
  return {
    ...t,
    excelLink: JSON.stringify({ sheet, columns: cols, initial, raw }),
  };
}
const desktop = (window as any).__TAURI__?.core.invoke;
function previousWrites(data: Data) {
  return data.receipt
    ? [
        {
          name: data.receipt.name,
          time: data.receipt.time,
          backup: data.receipt.backup,
        },
        ...(data.previousWrites || []),
      ].slice(0, 9)
    : [];
}
function markerOf(raw: string | null) {
  if (!raw) return null;
  try {
    const m = JSON.parse(raw);
    if (
      typeof m?.target === "string" &&
      typeof m.source === "string" &&
      typeof m.hash === "string" &&
      (m.backup === undefined || typeof m.backup === "string")
    )
      return m;
  } catch {}
  return null;
}
export function ExcelCopy({
  onBusy,
  refresh,
  data,
  persist,
}: {
  data: Data;
  refresh: () => void;
  onBusy: (v: boolean) => void;
  persist: (d: Data) => Promise<boolean>;
}) {
  const [linked, link] = useState(() => {
    try {
      const raw = localStorage.getItem("autoWorkbook");
      return raw && typeof JSON.parse(raw)?.target === "string" ? raw : null;
    } catch {
      return null;
    }
  });
  function disconnect() {
    localStorage.removeItem("autoWorkbook");
    localStorage.removeItem("linkIssue");
    link(null);
    refresh();
  }
  const [intent, changeIntent] = useState(() =>
    localStorage.getItem("writeIntent"),
  );
  function journal(value: string) {
    if (value) localStorage.setItem("writeIntent", value);
    else localStorage.removeItem("writeIntent");
    changeIntent(value);
    refresh();
  }
  const [target, choose] = useState(""),
    [windows, enable] = useState(false);
  const [adds, include] = useState<string[]>([]);
  const queue = data.rows.filter((x) => data.queue?.[caseKey(x)]);
  const log = async (keys: Set<string>, state: string) => {
    const next = { ...data.queue };
    for (const k of keys) next[k] = state;
    if (keys.size) return persist({ ...data, queue: next });
    return true;
  };
  const [plan, set] = useState<Plan | null>(null),
    [progress, stage] = useState(""),
    [message, msg] = useState(""),
    [picked, pick] = useState<Set<string>>(new Set()),
    [filter, show] = useState(""),
    [limit, more] = useState(50);
  const changes = plan?.changes || [];
  const selected = changes.filter((c) => picked.has(c.key) && !c.blocked);
  const groups =
    plan?.additions.filter((b) => adds.includes(b.sheet) && !b.blocked) || [];
  const count =
    selected.length + groups.reduce((n, g) => n + g.tickets.length, 0);
  const visible = changes.filter(
    (c) => !filter || (c.blocked ? "Protected" : c.kind) === filter,
  );
  async function run(fn: () => Promise<void>) {
    onBusy(true);
    stage("Working…");
    msg("");
    try {
      await fn();
    } catch (e) {
      msg(String(e));
    } finally {
      stage("");
      onBusy(false);
    }
  }
  async function loadFile(file: File) {
    set(null);
    include([]);
    show("");
    more(50);
    const result = await compare(file, data, stage);
    set(result);
    pick(
      new Set(
        result.changes
          .filter((c) => c.kind === "App edit" && !c.blocked)
          .map((c) => c.key),
      ),
    );
  }
  async function save(update = false) {
    if (!plan) return;
    if (update && localStorage.getItem("writeIntent"))
      throw Error("Verify the previous local write first.");
    const keys = new Set(groups.flatMap((g) => g.tickets.map(caseKey)));
    for (const x of queue) {
      const edits = changes.filter(
        (c) =>
          c.id === x.id &&
          c.sheet ===
            (x.excelLink ? JSON.parse(x.excelLink).sheet : x.customer) &&
          c.kind !== "Excel only",
      );
      if (
        !plan.incomplete.has(caseKey(x)) &&
        edits.length &&
        edits.every((c) => selected.includes(c))
      )
        keys.add(caseKey(x));
    }
    try {
      if (
        update &&
        !confirm(
          "Replace the selected local workbook with " +
            count +
            " reviewed changes?\n" +
            target +
            "\n\nA local recovery copy will be saved. OneDrive may share these changes with everyone who has access. Close Excel first.",
        )
      )
        return;
      stage("Building and verifying changes…");
      const { bytes, verified } = await generate(plan, selected, groups, stage);
      if (!equal(plan.bytes, new Uint8Array(await plan.file.arrayBuffer())))
        throw Error("File changed during export. Compare again.");
      stage("Saving verified workbook…");
      const invoke = (window as any).__TAURI__?.core.invoke;
      if (invoke) {
        const packet = new Uint8Array(4 + plan.bytes.length + bytes.length);
        new DataView(packet.buffer).setUint32(0, plan.bytes.length, true);
        packet.set(plan.bytes, 4);
        packet.set(bytes, 4 + plan.bytes.length);
        if (update) {
          disconnect();
          const hash = await digest(bytes);
          const rows = data.rows.map((t) =>
            refreshed(t, verified, selected, groups),
          );
          const marker = { target, hash, source: await digest(plan.bytes) };
          journal(JSON.stringify(marker));
          const backup = await invoke(
            "update_local_workbook",
            packetFor(target, packet),
          );
          journal(JSON.stringify({ ...marker, backup }));
          const queue = { ...data.queue };
          for (const k of keys) queue[k] = "Local write · cloud unverified";
          set(null);
          include([]);
          const ok = await persist({
            ...data,
            rows,
            queue,
            previousWrites: previousWrites(data),
            receipt: {
              hash,
              backup,
              time: new Date().toLocaleString(),
              name: target,
            },
          });
          if (ok) journal("");
          msg(
            "Local workbook updated. SharePoint delivery unverified. Backup: " +
              backup +
              (ok ? "" : " · Workspace changed. Reload and compare again."),
          );
          return;
        }
        if (!(await invoke("export_workbook", packet.buffer))) {
          msg("Save cancelled.");
          return;
        }
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([bytes], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }),
        );
        a.download = "CaseFlow-reviewed.xlsx";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }
      const logged = await log(
        keys,
        invoke ? "Saved copy" : "Download requested",
      );
      msg(
        (logged ? "" : "Queue update failed. ") +
          "Verified " +
          count +
          " edits. " +
          (invoke ? "Copy and source backup saved." : "Download requested.") +
          " Open in Excel to recalculate formulas.",
      );
    } catch (err) {
      await log(keys, "Failed");
      throw err;
    }
  }
  return (
    <section className="importer">
      {intent && !markerOf(intent) && (
        <div role="alert">
          <h2>Unreadable workbook recovery record</h2>
          <p>
            Updates are blocked. Inspect the original workbook and local backups
            before clearing this warning.
          </p>
          <button
            onClick={() => {
              if (
                confirm(
                  "Have you checked the original file and backup? Clear only the damaged record?",
                )
              ) {
                disconnect();
                journal("");
                set(null);
              }
            }}
          >
            Clear damaged record
          </button>
        </div>
      )}
      {markerOf(intent) && (
        <div role="alert">
          <h2>Verify your previous Excel update</h2>
          <p>
            Check the original local workbook before retrying. A write may have
            finished without updating the workspace.
          </p>
          <p className="value">{JSON.parse(intent).target}</p>
          {JSON.parse(intent).backup && (
            <p>Backup · {JSON.parse(intent).backup}</p>
          )}
          <button
            disabled={!!progress}
            onClick={() =>
              run(async () => {
                const pending = JSON.parse(intent);
                const raw = await desktop("pick_workbook");
                if (!raw) return;
                const [path] = await desktop("workbook_info");
                if (path !== pending.target)
                  throw Error("Choose the same workbook.");
                const current = await digest(new Uint8Array(raw));
                const explanation =
                  current === pending.source
                    ? "Source unchanged."
                    : current === pending.hash
                      ? "Written file verified."
                      : "Workbook has other changes. Inspect it in Excel.";
                if (
                  confirm(
                    explanation + " Clear this warning and compare again?",
                  )
                ) {
                  disconnect();
                  journal("");
                  set(null);
                  msg(
                    explanation +
                      " Compare again before applying further changes.",
                  );
                }
              })
            }
          >
            Verify previous write
          </button>
        </div>
      )}
      <details>
        <summary>Export queue · {queue.length} cases</summary>
        <p>Local saves do not confirm delivery to SharePoint.</p>
        {queue.map((t) => (
          <p key={caseKey(t)}>
            {t.id} · {t.customer} · {data.queue![caseKey(t)]}
          </p>
        ))}
      </details>
      {data.receipt && (
        <details>
          <summary>Last local update · {data.receipt.time}</summary>
          <p>{data.receipt.name}</p>
          <p>Recovery file · {data.receipt.backup}</p>
          <p>
            Download a fresh copy from SharePoint and compare the file contents
            here. A match checks this file only.
          </p>
          <input
            aria-label="Check downloaded copy"
            type="file"
            accept=".xlsx"
            disabled={!!progress}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                run(async () => {
                  msg(
                    (await digest(new Uint8Array(await file.arrayBuffer()))) ===
                      data.receipt!.hash
                      ? "File matches the last local update."
                      : "File differs. Check the SharePoint version and any later edits.",
                  );
                });
            }}
          />
        </details>
      )}
      {linked && (
        <p>
          Automatic updates enabled for {JSON.parse(linked).target}{" "}
          <button onClick={disconnect}>Disconnect</button>
        </p>
      )}
      <div className="picker">
        <div>
          <h2>{plan?.file.name || "Compare with Excel"}</h2>
          <span>
            Select the latest .xlsx. Desktop saves a second, unencrypted
            .source.xlsx backup beside your export.
          </span>
        </div>
        {desktop ? (
          <button
            className="primary"
            disabled={!!progress}
            onClick={() =>
              run(async () => {
                const raw = await desktop("pick_workbook");
                if (raw.byteLength) {
                  disconnect();
                  set(null);
                  const [path, canUpdate] = await desktop("workbook_info");
                  choose(path);
                  enable(canUpdate);
                  await loadFile(new File([raw], path.split(/[\\/]/).pop()));
                }
              })
            }
          >
            Compare workbook
          </button>
        ) : (
          <label className="primary pick">
            Compare workbook
            <input
              type="file"
              accept=".xlsx"
              disabled={!!progress}
              onChange={(ev) => {
                const file = ev.target.files?.[0];
                ev.target.value = "";
                if (file) run(() => loadFile(file));
              }}
            />
          </label>
        )}
      </div>
      <p role="status">{progress || message}</p>
      {plan && (
        <>
          {windows && !linked && (
            <details className="folder">
              <summary>Automatic updates · Windows</summary>
              <p>{target}</p>
              <p>
                For the sole editor only. Close Excel before editing cases.
                Eligible edits replace this file after each save and create
                unencrypted local backups. OneDrive may share changes. New cases
                and conflicts need review. Selecting another workbook turns this
                off.
              </p>
              <button
                disabled={!!progress || !!intent || !plan.matched}
                onClick={() =>
                  run(async () => {
                    if (
                      !confirm(
                        "Enable automatic replacement after eligible case saves?\n" +
                          target +
                          "\nThis stays on across restarts. Close Excel first.",
                      )
                    )
                      return;
                    const value = JSON.stringify({
                      target,
                      hash: await digest(plan.bytes),
                    });
                    localStorage.setItem("autoWorkbook", value);
                    localStorage.removeItem("linkIssue");
                    link(value);
                    refresh();
                  })
                }
              >
                Enable automatic updates
              </button>
            </details>
          )}
          {plan.additions.map((g) => (
            <div key={g.sheet} className="picker">
              <label>
                <input
                  style={{ width: "auto" }}
                  type="checkbox"
                  disabled={!!g.blocked || !!progress}
                  checked={adds.includes(g.sheet)}
                  onChange={(ev) =>
                    include(
                      ev.target.checked
                        ? [...adds, g.sheet]
                        : adds.filter((s) => s !== g.sheet),
                    )
                  }
                />{" "}
                Append {g.tickets.length} to {g.sheet}
              </label>
              <span>
                {g.tickets.map((t) => t.id).join(", ")} ·{" "}
                {g.blocked || "After row " + g.template}
                {g.missing.length ? " · Omitted: " + g.missing.join(", ") : ""}
              </span>
            </div>
          ))}
          <h2>
            {plan.matched} matched cases · {changes.length} field differences
          </h2>
          <p>
            App edits start selected. Excel-only edits stay in Excel. For
            conflicts or older cases without an import baseline, check each
            value you want to replace.
          </p>
          <details>
            <summary>
              {plan.warnings.length} unmatched rows, sheets or fields
            </summary>
            <div className="scroll">
              {plan.warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          </details>
          <div className="tools">
            <select
              aria-label="Difference type"
              value={filter}
              onChange={(ev) => {
                show(ev.target.value);
                more(50);
              }}
            >
              <option value="">All differences</option>
              {["App edit", "Conflict", "Unverified", "Protected"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button
              onClick={() => {
                include([]);
                pick(new Set());
              }}
            >
              Clear selection
            </button>
            <button
              onClick={() => (
                include([]),
                pick(
                  new Set(
                    changes
                      .filter((c) => !c.blocked && c.kind === "App edit")
                      .map((c) => c.key),
                  ),
                )
              )}
            >
              Select app edits only
            </button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Apply",
                    "Sheet / ID",
                    "Field",
                    "Excel",
                    "CaseFlow",
                    "Decision",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, limit).map((c, i) => (
                  <tr key={c.key + i}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={c.id + " " + labels[c.field]}
                        disabled={!!c.blocked || !!progress}
                        checked={!c.blocked && picked.has(c.key)}
                        onChange={(ev) => {
                          const next = new Set(picked);
                          ev.target.checked
                            ? next.add(c.key)
                            : next.delete(c.key);
                          pick(next);
                        }}
                      />
                    </td>
                    <td>
                      {c.sheet} · {c.addr}
                      <div>{c.id}</div>
                    </td>
                    <td>{labels[c.field]}</td>
                    <td className="value">{c.before || "Blank"}</td>
                    <td className="value">{c.after || "Blank"}</td>
                    <td className={c.kind === "Conflict" ? "late" : ""}>
                      {c.blocked || c.kind}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && <p>No differences in this view.</p>}
            {visible.length > limit && (
              <button onClick={() => more(limit + 100)}>Show more</button>
            )}
          </div>
          <div className="tools">
            <span>
              All selected fields across filters will be copied. New rows
              require explicit selection. Save copy leaves the original
              unchanged.
            </span>
            <button
              className="primary"
              disabled={!count || !!progress}
              onClick={() => run(() => save())}
            >
              Save copy · {count}
            </button>
            {windows && (
              <details className="folder">
                <summary>Update selected file in place · Windows</summary>
                <p>{target}</p>
                <p>
                  Use an approved test workbook in a synced SharePoint folder.
                  Close Excel and wait for OneDrive to finish first. An
                  unencrypted recovery file is stored in local app data.
                </p>
                <button
                  disabled={!count || !!progress}
                  onClick={() => run(() => save(true))}
                >
                  Update local workbook · {count}
                </button>
              </details>
            )}
          </div>
        </>
      )}
    </section>
  );
}

// Only apply a single linked case to the exact workbook the user approved.
// Non-mapped fields, pending changes from another edit and external edits stop the write.
export async function autoUpdate(
  data: Data,
  old: Ticket,
  item: Ticket,
  commit: (d: Data) => Promise<void>,
) {
  const { target, hash } = JSON.parse(localStorage.getItem("autoWorkbook")!);
  if (!old.excelLink || localStorage.getItem("writeIntent"))
    throw Error("Compare this case manually.");
  const raw = await desktop("read_linked_workbook", { target });
  const source = new Uint8Array(raw);
  if ((await digest(source)) !== hash)
    throw Error("Workbook changed. Compare the latest file.");
  const plan = await compare(
    new File([source], "linked.xlsx"),
    { rows: [item], reports: [] },
    () => {},
  );
  const selected = plan.changes;
  const fields = Object.keys(labels).filter(
    (k) => (old[k] ?? "") !== (item[k] ?? ""),
  );
  if (
    !fields.length ||
    plan.matched !== 1 ||
    plan.incomplete.size ||
    selected.length !== fields.length ||
    selected.some(
      (c) => c.blocked || c.kind !== "App edit" || !fields.includes(c.field),
    ) ||
    JSON.stringify(old.estimate) !== JSON.stringify(item.estimate)
  )
    throw Error("Some changes need manual review.");
  const { bytes, verified } = await generate(plan, selected, [], () => {});
  const updated = refreshed(item, verified, selected, []);
  if (updated === item) throw Error("Could not verify linked case.");
  const packet = new Uint8Array(4 + source.length + bytes.length);
  new DataView(packet.buffer).setUint32(0, source.length, true);
  packet.set(source, 4);
  packet.set(bytes, source.length + 4);
  const marker = { target, source: hash, hash: await digest(bytes) };
  const active = JSON.parse(localStorage.getItem("autoWorkbook") || "null");
  if (
    active?.target !== target ||
    active.hash !== hash ||
    localStorage.writeIntent
  )
    throw Error("Workbook link changed. Compare again.");
  localStorage.setItem("writeIntent", JSON.stringify(marker));
  const backup = await desktop(
    "update_local_workbook",
    packetFor(target, packet),
  );
  localStorage.setItem("writeIntent", JSON.stringify({ ...marker, backup }));
  await commit({
    ...data,
    rows: data.rows.map((t) => (t === item ? updated : t)),
    queue: { ...data.queue, [caseKey(item)]: "Local write · cloud unverified" },
    previousWrites: previousWrites(data),
    receipt: {
      backup,
      hash: marker.hash,
      name: target,
      time: new Date().toLocaleString(),
    },
  });
  if (localStorage.getItem("autoWorkbook") === JSON.stringify(active))
    localStorage.setItem(
      "autoWorkbook",
      JSON.stringify({ target, hash: marker.hash }),
    );
  localStorage.removeItem("writeIntent");
}
