import { record } from "./storage";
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
const dateFields = ["opened", "assigned", "advised", "due", "closed"] as const;
function dateValue(text: string, epoch1904: boolean) {
  if (
    /^\d{5}(?:\.\d+)?$/.test(text) &&
    Number(text) >= 20000 &&
    Number(text) < 70000
  ) {
    const epoch = epoch1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
    return new Date(epoch + Math.floor(Number(text)) * 86400000)
      .toISOString()
      .slice(0, 10);
  }
  if (!text) return "";
  const iso = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  const local = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (iso)
    return [iso[1], iso[2].padStart(2, "0"), iso[3].padStart(2, "0")].join("-");
  if (local && (+local[1] > 12 || +local[1] === +local[2]))
    return [
      local[3],
      local[2].padStart(2, "0"),
      local[1].padStart(2, "0"),
    ].join("-");
  return text;
}
function validDate(s: string) {
  if (!s) return true;
  const d = new Date(s + "T00:00:00Z");
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(+d) &&
    d.toISOString().slice(0, 10) === s
  );
}
function groupStatus(raw: string) {
  return /^on hold$/i.test(raw)
    ? "On hold"
    : /^cancelled$|^canceled$/i.test(raw)
      ? "Cancelled"
      : /^(completed|closed|done)$/i.test(raw)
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
}
function normalizePriority(urgency: string) {
  return (
    priorities.find((p) => p.toLowerCase() === urgency.toLowerCase()) || urgency
  );
}
const mapFields = {
  id: "Case ID",
  status: "Status",
  priority: "Priority",
  assigned: "Assigned on",
  advised: "Advised date",
  customer: "Customer",
  owner: "Owner",
  hours: "Effort hours",
  due: "Due date",
  opened: "Opened on",
  closed: "Finished date",
  comments: "Comments",
  unit: "Business unit",
  title: "Description",
  kind: "Case type",
  openedBy: "Opened by",
  action: "Corrective action",
  opportunity: "Opportunity ID",
  note: "Next action",
};
export type Entry = {
  columns: Record<string, string>;
  path: string;
  initial: Record<string, string>;

  epoch1904: boolean;
  source: Record<string, string>;
  sheet: string;
  line: number;
  raw: string;
  row: Ticket;
  excluded?: boolean;
};
function parse(
  grid: unknown[][],
  sheet: string,
  rowMap: number[],
  epoch1904: boolean,
) {
  const i = grid.findIndex((r) => r.some((v) => /^case id$/i.test(cell(v))));
  if (i < 0) return [];
  const keys = grid[i].map((x) => cell(x).toLowerCase().replace(/\s+/g, " "));
  if (!keys.some((k) => /request description|short description/.test(k)))
    return [];
  const entries: Entry[] = [];
  const columns: Record<string, string> = {};
  const patterns = {
    id: /^case id$/,
    title: /request description|short description/,
    customer: /^customer$/,
    status: /^status$/,
    priority: /^priority$/,
    owner: /^(assigned to|assignee)$/,
    hours: /^(support )?effort (hrs|hours)|^effort \(hrs\)/,
    opened: /^opened on$|^actual start date$/,
    due: /^due date$|^expected delivery date$|^planned complet/,
    openedBy: /^opened by$/,
    assigned: /^(assigned|assgined) on$/,
    advised: /^advised date$/,
    unit: /^(business unit|module)$/,
    action: /^corrective action/,
    comments: / comments$|^comments$/,
    opportunity: /^opportunity/,
    kind: /^case type$/,
    note: /^friday note/,
    closed: /^finished date|^actual complet/,
  };
  for (const [field, pattern] of Object.entries(patterns)) {
    const col = keys.findIndex((h) => pattern.test(h));
    if (col >= 0) columns[field] = col + 1 + " · " + cell(grid[i][col]);
  }

  grid.slice(i + 1).forEach((r, j) => {
    const get = (pattern: RegExp) =>
      cell(r[keys.findIndex((h) => pattern.test(h))]);
    const id = get(/^case id$/),
      title = get(/request description|short description/),
      raw = get(/^status$/);
    if (!title && !id && !raw) return;
    const status = groupStatus(raw),
      priority = normalizePriority(get(/^priority$/));
    const hours = get(/^(support )?effort (hrs|hours)|^effort \(hrs\)/);
    const asDate = (text: string) => dateValue(text, epoch1904);
    const source: Record<string, string> = {};
    keys.forEach((k, col) => {
      if (k) source[col + 1 + " · " + cell(grid[i][col])] = cell(r[col]);
    });
    entries.push({
      columns,
      path: "",
      initial: {},
      epoch1904,
      source,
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
        opened: asDate(get(/^opened on$|^actual start date$/)),
        due: asDate(
          get(/^due date$|^expected delivery date$|^planned complet/),
        ),
        openedBy: get(/^opened by$/),
        assigned: asDate(get(/^(assigned|assgined) on$/)),
        advised: asDate(get(/^advised date$/)),
        unit: get(/^(business unit|module)$/),
        action: get(/^corrective action/),
        comments: get(/ comments$|^comments$/),
        opportunity: get(/^opportunity/),
        kind: get(/^case type$/),
        note: get(/^friday note/),
        closed:
          status === "Completed"
            ? asDate(get(/^finished date|^actual complet/))
            : "",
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
  for (const e of entries)
    for (const field of Object.keys(e.columns))
      e.initial[field] = e.row[field] || "";
  return entries;
}
const statuses = [
  "Pending",
  "In progress",
  "Waiting",
  "Completed",
  "On hold",
  "Cancelled",
];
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
  for (const k of dateFields)
    if (!validDate(t[k] || "")) return "Check date · " + k;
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
  const [mappingSheet, setSheet] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [loaded, loadedSession] = useState(false);
  React.useEffect(() => {
    let active = true;
    record("import")
      .then((saved) => {
        if (!active || !saved) return;
        name(saved.file);
        set(saved.entries);
        skip(saved.skipped);
        msg("Recovered your previous import review.");
      })
      .catch(() => msg("Could not read the saved import review."))
      .finally(() => {
        if (active) loadedSession(true);
      });
    return () => {
      active = false;
    };
  }, []);
  React.useEffect(() => {
    if (!loaded || progress) return;
    record("import", entries.length ? { entries, file, skipped } : null).catch(
      () => msg("Import review could not be saved. Keep this window open."),
    );
  }, [entries, loaded, progress]);
  function closeDraft() {
    if (
      draft === entries[index] ||
      confirm("Discard these import corrections?")
    )
      edit(null);
  }
  const source = entries.find((t) => t.sheet === mappingSheet)?.source;
  const remembered = React.useMemo(() => {
    if (!source) return {};
    for (const t of data.rows) {
      if (!t.excelLink) continue;
      const link = JSON.parse(t.excelLink);
      if (
        link.sheet === mappingSheet &&
        Object.values(link.columns).every((c) =>
          Object.hasOwn(source, String(c)),
        )
      )
        return Object.fromEntries(
          Object.entries(link.columns).filter(([k]) => k in mapFields),
        ) as Record<string, string>;
    }
    return {};
  }, [source, data.rows, mappingSheet]);

  const profileId = JSON.stringify([mappingSheet, Object.keys(source || {})]);
  const savedMapping = data.mappings?.[profileId];
  const [bulkValue, bulk] = useState("");
  const [rawValue, rawChoice] = useState("");
  const bulkField =
    reason === "Unknown status"
      ? "status"
      : reason === "Check priority"
        ? "priority"
        : reason === "Check effort"
          ? "hours"
          : "";
  React.useEffect(() => {
    bulk("");
    rawChoice("");
  }, [reason, sheet, tab, query, file]);
  function applyMapping() {
    const fields = Object.entries(mapping).filter(([, v]) => v);
    if (!fields.length || !source) return;
    const affected = entries.filter((t) => t.sheet === mappingSheet).length;
    if (
      !confirm(
        "Replace selected fields on " +
          affected +
          " pending rows in " +
          mappingSheet +
          "? This includes previous corrections.",
      )
    )
      return;
    set(
      entries.map((t) => {
        if (t.sheet !== mappingSheet) return t;
        const row = { ...t.row };
        const raw = mapping.status ? t.source[mapping.status] || "" : t.raw;
        if (mapping.status) row.status = groupStatus(raw);
        for (const [key, column] of fields) {
          if (key === "status") continue;
          const value = t.source[column] || "";
          row[key] =
            key === "closed" && row.status !== "Completed"
              ? ""
              : dateFields.includes(key)
                ? dateValue(value, t.epoch1904)
                : key === "priority"
                  ? normalizePriority(value)
                  : value;
        }
        if (row.status !== "Completed") row.closed = "";
        row.history = [
          ...(row.history || []),
          "Mapped " + fields.map(([k, c]) => k + " from " + c).join(", "),
        ];
        const columns = { ...t.columns },
          initial = { ...t.initial };
        for (const [k, v] of fields) {
          columns[k] = v;
          initial[k] = row[k] || "";
        }
        return { ...t, row, raw, columns, initial };
      }),
    );
    msg("Rechecked " + affected + " rows after mapping.");
    setMapping({});
    reset(0);
  }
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
  const rawFor = (entry: Entry) =>
    bulkField === "status" ? entry.raw : entry.row[bulkField] || "";
  const chosen = shown.filter(
    (g) => JSON.stringify(rawFor(g.entry)) === rawValue,
  );
  function correctBatch() {
    if (!chosen.length || !bulkField || !bulkValue || !sheet) return;
    if (
      !confirm(
        "Change " +
          bulkField +
          " from " +
          (JSON.parse(rawValue) || "blank") +
          " to " +
          bulkValue +
          " on " +
          chosen.length +
          " matching rows in " +
          sheet +
          "? This includes matching rows beyond this page. " +
          (bulkField === "hours"
            ? "Corrected hours can appear in the Excel comparison."
            : "Original Excel labels will be preserved."),
      )
    )
      return;
    const affected = new Set(chosen.map((g) => g.i));
    set(
      entries.map((entry, i) =>
        !affected.has(i)
          ? entry
          : {
              ...entry,
              // Classify imported labels without queuing replacements of workbook vocabulary.
              initial:
                bulkField === "hours"
                  ? entry.initial
                  : { ...entry.initial, [bulkField]: bulkValue },
              row: {
                ...entry.row,
                [bulkField]: bulkValue,
                history: [
                  ...(entry.row.history || []),
                  "Reviewed " +
                    bulkField +
                    " · " +
                    (rawFor(entry) || "blank") +
                    " → " +
                    bulkValue,
                ],
              },
            },
      ),
    );
    msg(
      "Rechecked " +
        chosen.length +
        " rows. Other issues may still need review.",
    );
    rawChoice("");
    bulk("");
  }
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
    setSheet("");
    setMapping({});
    msg("");
    reset(0);
    scan("Opening workbook…");
    try {
      const buffer = await f.arrayBuffer();
      const { all, other } = await scanBook(buffer, scan);
      name(f.name);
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
    const records = ready.map(({ entry: t }) => ({
      ...t.row,
      excelLink: JSON.stringify({
        sheet: t.sheet,
        columns: t.columns,
        initial: t.initial,
        raw: Object.fromEntries(
          Object.entries(t.columns).map(([k, v]) => [k, t.source[v]]),
        ),
      }),
    }));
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
            disabled={!loaded || !!progress || busy}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) loadFile(f);
            }}
          />
        </label>
      </div>
      {entries.length > 0 && (
        <button
          disabled={busy || !!progress}
          onClick={() => {
            if (
              confirm("Clear the unfinished import and its local corrections?")
            ) {
              set([]);
              skip([]);
              name("");
              msg("");
            }
          }}
        >
          Clear import review
        </button>
      )}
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
          <details>
            <summary>Check column mapping</summary>
            <p>
              Override fields on one worksheet before importing. Leave a field
              unchanged to keep corrections. Empty source cells clear mapped
              values.
            </p>
            <select
              aria-label="Mapping worksheet"
              value={mappingSheet}
              onChange={(ev) => {
                setSheet(ev.target.value);
                setMapping({});
              }}
            >
              <option value="">Choose sheet</option>
              {Array.from(new Set(entries.map((t) => t.sheet))).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            {source && (
              <>
                {Object.keys(remembered).length > 0 && (
                  <button onClick={() => setMapping(remembered)}>
                    Load previous mapping
                  </button>
                )}
                {savedMapping && (
                  <button onClick={() => setMapping(savedMapping)}>
                    Load saved sheet profile
                  </button>
                )}
                <button
                  disabled={busy || !Object.values(mapping).some(Boolean)}
                  onClick={async () => {
                    if (
                      savedMapping &&
                      !confirm(
                        "Replace the saved mapping for this worksheet layout?",
                      )
                    )
                      return;
                    const overrides = Object.fromEntries(
                      Object.entries(mapping).filter(([, v]) => v),
                    );
                    if (
                      await save({
                        ...data,
                        mappings: { ...data.mappings, [profileId]: overrides },
                      })
                    )
                      msg(
                        "Sheet profile saved. Load it for the same sheet name and column layout.",
                      );
                  }}
                >
                  Save sheet profile
                </button>
                <div className="mapping">
                  {Object.entries(mapFields).map(([k, title]) => (
                    <label key={k}>
                      {title}
                      <select
                        aria-label={"Map " + title}
                        value={mapping[k] || ""}
                        onChange={(ev) =>
                          setMapping({ ...mapping, [k]: ev.target.value })
                        }
                      >
                        <option value="">Keep current value</option>
                        {Object.keys(source).map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <button
                  disabled={busy || !Object.values(mapping).some(Boolean)}
                  onClick={applyMapping}
                >
                  Apply and recheck
                </button>
              </>
            )}
          </details>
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
          {tab === 1 && bulkField && (
            <div className="caseTools">
              {!sheet ? (
                "Choose one worksheet to correct matching values together."
              ) : (
                <>
                  <select
                    aria-label="Original value"
                    value={rawValue}
                    onChange={(ev) => rawChoice(ev.target.value)}
                  >
                    <option value="">Original value</option>
                    {Array.from(new Set(shown.map((g) => rawFor(g.entry)))).map(
                      (v) => (
                        <option key={v} value={JSON.stringify(v)}>
                          {v || "Blank"}
                        </option>
                      ),
                    )}
                  </select>
                  {bulkField === "hours" ? (
                    <input
                      aria-label="Corrected hours"
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Hours per case"
                      value={bulkValue}
                      onChange={(ev) => bulk(ev.target.value)}
                    />
                  ) : (
                    <select
                      aria-label="Corrected value"
                      value={bulkValue}
                      onChange={(ev) => bulk(ev.target.value)}
                    >
                      <option value="">Choose correction</option>
                      {(bulkField === "priority" ? priorities : statuses).map(
                        (v) => (
                          <option key={v}>{v}</option>
                        ),
                      )}
                    </select>
                  )}
                  <button
                    disabled={
                      busy ||
                      !chosen.length ||
                      !bulkValue ||
                      (bulkField === "hours" &&
                        !/^\d+(\.\d+)?$/.test(bulkValue))
                    }
                    onClick={correctBatch}
                  >
                    Correct {chosen.length} matching rows
                  </button>
                </>
              )}
            </div>
          )}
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
          className="editor"
          aria-labelledby="importTitle"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(ev) => {
            ev.preventDefault();
            closeDraft();
          }}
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
            <div className="formTop">
              <h2 id="importTitle">
                {draft.sheet} · Row {draft.line}
              </h2>
              <button
                type="button"
                aria-label="Close review"
                title="Close without adding (Esc)"
                onClick={closeDraft}
              >
                ×
              </button>
            </div>
            <div className="fields">
              <p className="wide">
                Excel priority · {entries[index].row.priority || "Blank"} ·
                Excel status · {draft.raw || "Blank"}{" "}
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
                  ...dateFields.filter(
                    (k) => k !== "closed" || draft.row.status === "Completed",
                  ),
                ] as const
              ).map((k) => {
                const values =
                  k === "priority"
                    ? priorities
                    : k === "status"
                      ? statuses
                      : null;
                const change = (ev) =>
                  edit({
                    ...draft,
                    row: { ...draft.row, [k]: ev.target.value },
                  });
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
                        opened: "Opened on",
                        assigned: "Assigned on",
                        advised: "Advised date",
                        due: "Due date",
                        closed: "Finished date",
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
                      <input
                        placeholder={
                          dateFields.includes(k) ? "YYYY-MM-DD" : undefined
                        }
                        value={draft.row[k] || ""}
                        onChange={change}
                      />
                    )}
                  </label>
                );
              })}
              <details>
                <summary>Original Excel values</summary>
                {Object.entries(draft.source).map(([k, v]) => (
                  <p key={k}>
                    {k} — {v || "Blank"}
                  </p>
                ))}
              </details>
              <span className="wide late" role="alert">
                {error}
              </span>
            </div>
            <div className="formActions">
              <button type="button" onClick={closeDraft}>
                Cancel
              </button>
              <button disabled={!!error} className="primary">
                Add to ready
              </button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
}

export async function scanBook(buffer: ArrayBuffer, scan: (s: string) => void) {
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
  const styles = paths.styles ? parseStyles(contents[paths.styles], xml) : {};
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
      // Some writers emit an empty inline-string cell without an <is> element.
      // Treat only empty cells as blank in the scan, never modify the source archive.
      const normalized = source.replace(
        /<c\b(?=[^>]*\bt=["']inlineStr["'])[^>]*(?:\/>|>\s*<\/c>)/g,
        "",
      );
      const parsed = parseSheet(normalized, xml, strings, styles, props, {});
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
        !!props.epoch1904,
      );
      for (const item of items) item.path = paths.sheets[relationId];
      if (items.length) all.push(...items);
      else other.push(s + " — no case rows");
    } catch {
      other.push(s + " — unable to read");
    }
  }
  return { all, other };
}
