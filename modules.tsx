import React, { useState } from "react";
import unpack from "./node_modules/read-excel-file/modules/read/unpackXlsxFileBrowser.js";
import parseProperties from "./node_modules/read-excel-file/modules/read/parseProperties.js";
import parseFilePaths from "./node_modules/read-excel-file/modules/read/parseFilePaths.js";
import parseStyles from "./node_modules/read-excel-file/modules/read/parseStyles.js";
import parseSharedStrings from "./node_modules/read-excel-file/modules/read/parseSharedStrings.js";
import parseSheet from "./node_modules/read-excel-file/modules/read/parseSheet.js";
import type { Ticket, Data } from "./app";
export const steps = [
  "Requirements",
  "Analysis",
  "Documentation",
  "Development",
  "Internal QA",
  "UAT",
  "Rework",
  "Deployment",
  "Communication",
  "Walkthrough",
];
export const total = (hours: string[] = []) =>
  hours.reduce((sum, h) => sum + Number(h || 0), 0);
export type Profile = {
  name: string;
  from: string;
  to: string;
  allocated: string;
  carry: string;
  contact: string;
};
type Props = { data: Data; save: (d: Data) => Promise<boolean>; busy: boolean };
export function Customers({
  data,
  save,
  busy,
  show,
}: Props & { show: (name: string) => void }) {
  const profiles = data.profiles || [];
  const names = Array.from(
    new Set([
      ...data.rows.map((x) => x.customer),
      ...profiles.map((p) => p.name),
    ]),
  ).sort();
  const [name, pick] = useState(names[0] || "");
  const profile = profiles.find((p) => p.name === name);
  const cases = data.rows.filter((x) => x.customer === name);
  const eligible = cases.filter(
    (x) =>
      (!profile?.from || x.opened >= profile.from) &&
      (!profile?.to || (x.opened && x.opened <= profile.to)),
  );
  const used = total(eligible.map((x) => x.hours || ""));
  return (
    <section>
      <select
        aria-label="Choose customer"
        value={name}
        onChange={(ev) => pick(ev.target.value)}
      >
        {names.map((c) => (
          <option key={c}>{c}</option>
        ))}
        <option value="">New customer</option>
      </select>
      {name && (
        <button onClick={() => show(name)}>View {cases.length} cases →</button>
      )}
      <form
        className="profile"
        key={name}
        onSubmit={async (ev) => {
          ev.preventDefault();
          const v = Object.fromEntries(
            new FormData(ev.currentTarget),
          ) as Profile;
          v.name = v.name.trim();
          if (
            !name &&
            names.some((c) => c.toLowerCase() === v.name.toLowerCase())
          )
            return alert("Customer already exists");
          if (v.from && v.to && v.to < v.from)
            return alert("Check contract dates");
          if (
            await save({
              ...data,
              profiles: [...profiles.filter((p) => p.name !== name), v],
            })
          ) {
            pick(v.name);
            alert("Profile saved");
          }
        }}
      >
        <h2>Customer & contract</h2>
        {Object.entries({
          name: "Customer",
          contact: "Contact",
          from: "Valid from",
          to: "Valid through",
          allocated: "Contract hours",
          carry: "Carried hours",
        }).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              name={k}
              required={k === "name"}
              pattern={k === "name" ? ".*\\S.*" : undefined}
              readOnly={k === "name" && !!name}
              type={
                ["from", "to"].includes(k)
                  ? "date"
                  : ["allocated", "carry"].includes(k)
                    ? "number"
                    : "text"
              }
              min="0"
              step="any"
              defaultValue={k === "name" ? name : profile?.[k] || ""}
            />
          </label>
        ))}
        <button className="primary" disabled={busy}>
          Save profile
        </button>
      </form>
      {profile && (
        <>
          <h2>Recorded effort · {used.toFixed(2)} h</h2>
          <p>
            {(Number(profile.allocated) + Number(profile.carry) - used).toFixed(
              2,
            )}{" "}
            h remaining (estimate)
          </p>
          <p>
            Includes all recorded effort on cases opened in the saved period.{" "}
            {cases.length - eligible.length} cases excluded by date or missing
            an opening date. Verify billable hours separately.
          </p>
        </>
      )}
    </section>
  );
}

const cell = (v: unknown) =>
  v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "").trim();
type Entry = {
  sheet: string;
  line: number;
  raw: string;
  row: Ticket;
  excluded?: boolean;
};
function parse(grid: unknown[][], sheet: string, rowMap: number[]) {
  const i = grid.findIndex((r) => r.some((v) => /^case id$/i.test(cell(v))));
  if (i < 0) return [];
  const keys = grid[i].map((x) => cell(x).toLowerCase().replace(/\s+/g, " "));
  if (!keys.some((k) => /request description|short description/.test(k)))
    return [];
  const entries: Entry[] = [];
  grid.slice(i + 1).forEach((r, j) => {
    const get = (pattern: RegExp) =>
      cell(r[keys.findIndex((h) => pattern.test(h))]);
    const id = get(/^case id$/),
      title = get(/request description|short description/),
      raw = get(/^status$/);
    if (!title && !id && !raw) return;
    const status = /^(completed|closed|done)$/i.test(raw)
      ? "Completed"
      : /^(new|not started|pending|pending quote)$/i.test(raw)
        ? "Pending"
        : /^(in progress|in analysis|uat|in testing)$/i.test(raw)
          ? "In progress"
          : /^(awaiting feedback|waiting|completed.*waiting.*confirmation)$/i.test(
                raw,
              )
            ? "Waiting"
            : "";
    const hours = get(/^(support )?effort (hrs|hours)|^effort \(hrs\)/);
    const priority = get(/^priority$/);
    entries.push({
      sheet,
      line: (rowMap[i + j + 1] ?? i + j + 1) + 1,
      raw,
      row: {
        id,
        title,
        customer: get(/^customer$/) || sheet,
        owner: get(/^(assigned to|assignee)$/),
        status,
        priority,
        hours,
        opened: get(/^opened on$/),
        openedBy: get(/^opened by$/),
        assigned: get(/^(assigned|assgined) on$/),
        advised: get(/^advised date$/),
        unit: get(/^(business unit|module)$/),
        action: get(/^corrective action/),
        comments: get(/ comments$|^comments$/),
        opportunity: get(/^opportunity/),
        kind: get(/^case type$/),
        note: get(/^friday note/),
        closed:
          status === "Completed" ? get(/^finished date|^actual complet/) : "",
        history: [
          "Imported · " +
            sheet +
            " · row " +
            ((rowMap[i + j + 1] ?? i + j + 1) + 1) +
            " · " +
            raw,
        ],
      },
    });
  });
  return entries;
}
const statuses = ["Pending", "In progress", "Waiting", "Completed"];
const priorities = ["High", "Medium", "Low"];
export const caseKey = (t: Ticket) =>
  JSON.stringify([t.customer.trim().toLowerCase(), t.id.trim().toLowerCase()]);
function problem(t: Ticket, ids: Set<string>) {
  if (!t.id.trim()) return "Missing ID";
  if (ids.has(caseKey(t))) return "Duplicate ID for customer";
  if (!t.title.trim()) return "Missing description";
  if (!t.customer.trim()) return "Missing customer";
  if (!statuses.includes(t.status)) return "Unknown status";
  if (!priorities.includes(t.priority)) return "Check priority";
  if (t.hours && (!/^\d+(\.\d+)?$/.test(t.hours) || !Number.isFinite(+t.hours)))
    return "Check effort";
  return "";
}
export function Importer({ data, save, busy }: Props) {
  const [entries, set] = useState<Entry[]>([]),
    [file, name] = useState(""),
    [progress, scan] = useState(""),
    [skipped, skip] = useState<string[]>([]),
    [message, msg] = useState(""),
    [tab, select] = useState(0),
    [sheet, filter] = useState(""),
    [query, search] = useState(""),
    [reason, why] = useState(""),
    [limit, more] = useState(40),
    [draft, edit] = useState<Entry | null>(null),
    [index, at] = useState(0);
  const known = new Set(data.rows.map((r) => caseKey(r)));
  const groups = entries.map((entry, i) => {
    const issue = problem(entry.row, known);
    const group = entry.excluded ? 2 : issue ? 1 : 0;
    if (group === 0) known.add(caseKey(entry.row));
    return { entry, i, issue, group };
  });
  const buckets = [0, 1, 2].map((n) => groups.filter((g) => g.group === n));
  const [ready, review, excluded] = buckets;
  const shown = buckets[tab].filter(
    ({ entry: t, issue }) =>
      (!reason || reason === issue) &&
      (!sheet || sheet === t.sheet) &&
      [t.row.id, t.row.customer, t.row.title, t.raw]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const ids = new Set(data.rows.map((r) => caseKey(r)));
  ready.forEach(({ entry, i }) => {
    if (i !== index) ids.add(caseKey(entry.row));
  });
  const error = draft ? problem(draft.row, ids) : "";
  function reset(n: number) {
    select(n);
    why("");
    filter("");
    search("");
    more(40);
  }
  async function loadFile(f: File) {
    if (
      entries.length &&
      !confirm("Replace the current import list and its corrections?")
    )
      return;
    name(f.name);
    msg("");
    set([]);
    skip([]);
    reset(0);
    scan("Opening workbook…");
    try {
      const buffer = await f.arrayBuffer();
      // The locked XLSX reader normally decompresses the full file once per sheet. Reuse the archive and shared XML within this scan only.
      const contents = await unpack(buffer);
      const xml = {
        createDocument(text: string) {
          return new DOMParser().parseFromString(text.trim(), "text/xml");
        },
      };
      const paths = parseFilePaths(contents["xl/_rels/workbook.xml.rels"], xml);
      const props = parseProperties(contents["xl/workbook.xml"], xml);
      const strings = paths.sharedStrings
        ? parseSharedStrings(contents[paths.sharedStrings], xml)
        : [];
      const styles = paths.styles
        ? parseStyles(contents[paths.styles], xml)
        : {};
      const sheets = props.sheets;
      const all: Entry[] = [],
        other: string[] = [];
      for (const [i, { name: s, relationId }] of sheets.entries()) {
        scan("Scanning " + (i + 1) + " / " + sheets.length + " · " + s);
        await new Promise((r) => setTimeout(r, 0));
        try {
          // Strip rows made exclusively of empty formatted cells before building the DOM.
          const source = contents[paths.sheets[relationId]].replace(
            /<row\b[^>]*>(?:\s*<c\b[^>]*\/>)+\s*<\/row>/g,
            "",
          );
          const parsed = parseSheet(source, xml, strings, styles, props, {});
          // Preserve worksheet coordinates without allocating the full Excel used range.
          const sparse = new Map<number, unknown[]>();
          for (const c of parsed.cells) {
            if (c.value == null) continue;
            if (!sparse.has(c.row)) sparse.set(c.row, []);
            sparse.get(c.row)![c.column - 1] = c.value;
          }
          const numbers = Array.from(sparse.keys()).sort((a, b) => a - b);
          const items = parse(
            numbers.map((n) => sparse.get(n)!),
            s,
            numbers.map((n) => n - 1),
          );
          if (items.length) all.push(...items);
          else other.push(s + " — no case rows");
        } catch {
          other.push(s + " — unable to read");
        }
      }
      set(all);
      skip(other);
      if (!all.length)
        msg(
          "No case rows found. Check for Case ID and request description headers.",
        );
    } catch {
      msg("Unable to open this file. Choose an unencrypted .xlsx workbook.");
    } finally {
      scan("");
    }
  }
  async function commit() {
    if (!ready.length || busy) return;
    const records = ready.map(({ entry }) => entry.row);
    if (await save({ ...data, rows: [...records, ...data.rows] })) {
      set(groups.filter((g) => g.group !== 0).map((g) => g.entry));
      reset(review.length ? 1 : 2);
      msg(
        "Imported " +
          records.length +
          " cases. " +
          (review.length + excluded.length) +
          " left in this session.",
      );
    }
  }
  return (
    <section className="importer">
      <div className="picker">
        <div>
          <h2>{file || "Import a workbook"}</h2>
          <span>Scan all customer sheets together. Excel stays unchanged.</span>
        </div>
        <label className="primary pick">
          {file ? "Change file" : "Choose Excel file"}
          <input
            type="file"
            accept=".xlsx"
            disabled={!!progress || busy}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) loadFile(f);
            }}
          />
        </label>
      </div>
      <p role="status">{progress || message}</p>
      {skipped.length > 0 && (
        <details>
          <summary>
            {skipped.length} {skipped.length === 1 ? "sheet" : "sheets"} without
            case rows
          </summary>
          {skipped.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </details>
      )}
      {entries.length > 0 && (
        <>
          <div className="tabs">
            {["Ready", "Review", "Excluded"].map((label, i) => (
              <button
                key={label}
                aria-pressed={tab === i}
                title={
                  [
                    "Validated cases across all sheets",
                    "Fix missing fields and conflicting IDs here",
                    "Restore a row to include it again",
                  ][i]
                }
                onClick={() => reset(i)}
              >
                {label} <strong>{buckets[i].length}</strong>
              </button>
            ))}
          </div>
          <div className="tools">
            <input
              placeholder="Find a case or customer"
              value={query}
              onChange={(ev) => search(ev.target.value)}
            />
            <select
              aria-label="Filter sheet"
              value={sheet}
              onChange={(ev) => filter(ev.target.value)}
            >
              <option value="">All sheets</option>
              {Array.from(new Set(entries.map((t) => t.sheet))).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            {tab === 1 && (
              <select
                aria-label="Review reason"
                value={reason}
                onChange={(ev) => why(ev.target.value)}
              >
                <option value="">All issues</option>
                {Array.from(new Set([...review.map((g) => g.issue), reason]))
                  .filter(Boolean)
                  .map((v) => (
                    <option key={v}>{v}</option>
                  ))}
              </select>
            )}
            <span>{shown.length} matching</span>
            {shown.length > 0 && (
              <button
                disabled={busy}
                onClick={() => {
                  const selected = new Set(shown.map((g) => g.i));
                  set(
                    entries.map((x, i) =>
                      selected.has(i) ? { ...x, excluded: tab !== 2 } : x,
                    ),
                  );
                }}
              >
                {tab === 2 ? "Restore" : "Exclude"} {shown.length} matching
              </button>
            )}
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["Sheet / row", "Case", "Status", "Effort", "Actions"].map(
                    (s) => (
                      <th key={s}>{s}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, limit).map(({ entry: t, i, issue }) => (
                  <tr key={i}>
                    <td>
                      {t.sheet}
                      <div>Row {t.line}</div>
                    </td>
                    <td>
                      {t.row.id || "No ID"} · {t.row.customer}
                      <div className="clip" title={t.row.title}>
                        {t.row.title || "No description"}
                      </div>
                    </td>
                    <td>
                      {issue ? (
                        <strong className="late">{issue}</strong>
                      ) : (
                        t.row.status
                      )}
                      <div>{t.raw}</div>
                    </td>
                    <td>{t.row.hours || "—"}</td>
                    <td>
                      <button
                        disabled={busy}
                        onClick={() => {
                          at(i);
                          edit(t);
                        }}
                      >
                        {tab === 1 ? "Fix" : "Edit"}
                      </button>{" "}
                      <button
                        disabled={busy}
                        onClick={() =>
                          set(
                            entries.map((x, j) =>
                              j === i ? { ...x, excluded: !x.excluded } : x,
                            ),
                          )
                        }
                      >
                        {tab === 2 ? "Restore" : "Exclude"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <p>No matching rows.</p>}
            {shown.length > limit && (
              <button onClick={() => more(limit + 80)}>Show more</button>
            )}
          </div>
          <div className="tools">
            <span>
              Import includes all ready rows across filters. Review and excluded
              rows stay here until you close the app.
            </span>
            <button
              className="primary"
              disabled={!ready.length || busy}
              onClick={commit}
            >
              Import {ready.length} ready
            </button>
          </div>
        </>
      )}
      {draft && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => edit(null)}
        >
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              if (error) return;
              const t = draft.row;
              const row = {
                ...t,
                id: t.id.trim(),
                title: t.title.trim(),
                customer: t.customer.trim(),
                closed: t.status === "Completed" ? t.closed : "",
                history: [
                  ...(t.history || []),
                  "Reviewed · " + t.id + " · " + t.status,
                ],
              };
              set(
                entries.map((x, i) =>
                  i === index ? { ...draft, row, excluded: false } : x,
                ),
              );
              edit(null);
              msg(row.id + " added to Ready.");
            }}
          >
            <h2>
              {draft.sheet} · Row {draft.line}
            </h2>
            <p className="wide">
              Excel priority · {entries[index].row.priority || "Blank"} · Excel
              status · {draft.raw || "Blank"}{" "}
              {error === "Duplicate ID for customer" &&
                " · Only assign a new ID if this is a different case."}
            </p>
            {(
              [
                "id",
                "customer",
                "title",
                "status",
                "priority",
                "hours",
              ] as const
            ).map((k) => {
              const values =
                k === "priority"
                  ? priorities
                  : k === "status"
                    ? statuses
                    : null;
              const change = (ev) =>
                edit({ ...draft, row: { ...draft.row, [k]: ev.target.value } });
              return (
                <label key={k} className={k === "title" ? "wide" : ""}>
                  {
                    {
                      id: "Case ID",
                      customer: "Customer",
                      title: "Description",
                      status: "Status",
                      priority: "Priority",
                      hours: "Hours",
                    }[k]
                  }
                  {values ? (
                    <select value={draft.row[k]} onChange={change}>
                      <option value="">Choose…</option>
                      {values.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  ) : k === "title" ? (
                    <textarea value={draft.row[k]} onChange={change} />
                  ) : (
                    <input value={draft.row[k] || ""} onChange={change} />
                  )}
                </label>
              );
            })}
            <span className="wide late" role="alert">
              {error}
            </span>
            <button type="button" onClick={() => edit(null)}>
              Cancel
            </button>
            <button disabled={!!error} className="primary">
              Add to ready
            </button>
          </form>
        </dialog>
      )}
    </section>
  );
}
