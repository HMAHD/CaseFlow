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
  file: File;
  bytes: Uint8Array;
  changes: Change[];
  warnings: string[];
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
  return { bytes, file, changes, warnings, matched, external };
}
async function generate(
  plan: Plan,
  selected: Change[],
  progress: (s: string) => void,
) {
  if (!selected.length || selected.some((c) => c.blocked))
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
  return out;
}

export function ExcelCopy({ data }: { data: Data }) {
  const [plan, set] = useState<Plan | null>(null),
    [progress, stage] = useState(""),
    [message, msg] = useState(""),
    [picked, pick] = useState<Set<string>>(new Set()),
    [filter, show] = useState(""),
    [limit, more] = useState(50);
  const changes = plan?.changes || [];
  const selected = changes.filter((c) => picked.has(c.key) && !c.blocked);
  const visible = changes.filter(
    (c) => !filter || (c.blocked ? "Protected" : c.kind) === filter,
  );
  async function run(fn: () => Promise<void>) {
    stage("Working…");
    msg("");
    try {
      await fn();
    } catch (e) {
      msg("No copy saved. " + String(e));
    } finally {
      stage("");
    }
  }
  async function save() {
    if (!plan) return;
    stage("Building a separate copy…");
    const bytes = await generate(plan, selected, stage);
    if (!equal(plan.bytes, new Uint8Array(await plan.file.arrayBuffer())))
      throw Error("File changed during export. Compare again.");
    stage("Saving verified workbook…");
    const invoke = (window as any).__TAURI__?.core.invoke;
    if (invoke) {
      if (!(await invoke("export_workbook", bytes.buffer))) {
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
    msg(
      "Verified " +
        selected.length +
        " edits. " +
        (invoke ? "Copy saved." : "Download requested.") +
        " Open in Excel to recalculate formulas.",
    );
  }
  return (
    <section className="importer">
      <div className="picker">
        <div>
          <h2>{plan?.file.name || "Compare with Excel"}</h2>
          <span>
            Select the latest .xlsx file. CaseFlow creates a separate copy.
          </span>
        </div>
        <label className="primary pick">
          Compare workbook
          <input
            type="file"
            accept=".xlsx"
            disabled={!!progress}
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              ev.target.value = "";
              if (file)
                run(async () => {
                  set(null);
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
                });
            }}
          />
        </label>
      </div>
      <p role="status">{progress || message}</p>
      {plan && (
        <>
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
            <button onClick={() => pick(new Set())}>Clear selection</button>
            <button
              onClick={() =>
                pick(
                  new Set(
                    changes
                      .filter((c) => !c.blocked && c.kind === "App edit")
                      .map((c) => c.key),
                  ),
                )
              }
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
              All selected fields across filters will be copied. New rows are
              not inserted. The original and SharePoint remain unchanged.
            </span>
            <button
              className="primary"
              disabled={!selected.length || !!progress}
              onClick={() => run(save)}
            >
              Save copy · {selected.length}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
