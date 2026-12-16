import { About } from "./about";
import {
  PanelsTopLeft,
  Tickets,
  CalendarCheck,
  Archive,
  Users,
  GitPullRequest,
  FileDown,
  History,
  FileUp,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  X,
} from "lucide-react";
const icons = [
  PanelsTopLeft,
  Tickets,
  CalendarCheck,
  Archive,
  Users,
  GitPullRequest,
  FileDown,
  History,
  FileUp,
  Settings,
];
import { ExcelCopy } from "./excel-copy";
import { Recovery } from "./recovery";
import {
  caseKey,
  Customers,
  Importer,
  steps,
  total,
  type Profile,
} from "./modules";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
const states = [
  "Pending",
  "In progress",
  "Waiting",
  "Completed",
  "On hold",
  "Cancelled",
];
const pages = [
  "Overview",
  "All cases",
  "Friday review",
  "Archive",
  "Customers",
  "Change requests",
  "Excel import",
  "Backup & restore",
  "Excel copy",
  "Settings",
];
const key = "caseflow-preview-v1";
const now = new Date();
function day(delta = 0) {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
const friday = day((12 - now.getDay()) % 7);
const start = day(((12 - now.getDay()) % 7) - 6);
const sample = [
  "Invoice export missing totals",
  "Confirm payroll access",
  "Order approval workflow",
  "Update reporting currency",
  "Review stock adjustment",
  "Refresh billing template",
  "Validate tax report",
  "Customer portal login",
  "Reconcile monthly statement",
  "New branch setup",
  "Check duplicate orders",
  "Export ledger to CSV",
].map((title, i) => ({
  id: "CF-" + (101 + i),
  title,
  customer: ["Oak Studio", "Atlas Foods", "Northstar", "Bloom Co"][i % 4],
  owner: ["Maya", "Alex", "Sam"][i % 3],
  status: states[[1, 2, 0, 1, 3, 1, 0, 3, 2, 1, 3, 0][i]],
  priority: i < 3 ? "High" : "Medium",
  note: i === 1 ? "Awaiting customer approval" : "",
  closed: [4, 7, 10].includes(i) ? day() : "",
}));
export type Ticket = (typeof sample)[number] & {
  due?: string;
  hours?: string;
  kind?: string;
  opened?: string;
  openedBy?: string;
  assigned?: string;
  advised?: string;
  unit?: string;
  action?: string;
  comments?: string;
  opportunity?: string;
  estimate?: string[];
  history?: string[];
  createdHere?: string;
  excelLink?: string;
};
type Report = {
  start: string;
  date: string;
  rows: Ticket[];
  notes: string;
  time: string;
};
export type Data = {
  receipt?: { name: string; hash: string; backup: string; time: string };
  queue?: Record<string, string>;
  profiles?: Profile[];
  rows: Ticket[];
  reports: Report[];
};

const invoke = (window as any).__TAURI__?.core.invoke;
let revision = 0;
async function persist(data: Data) {
  const payload = JSON.stringify(data);
  if (invoke) {
    await invoke("save_workspace", { revision, payload });
    revision++;
  } else localStorage.setItem(key, payload);
}
async function load() {
  const [version, payload] = invoke
    ? await invoke("load_workspace")
    : [0, null];
  revision = version;
  const initial = JSON.parse(
    payload ?? localStorage.getItem(key) ?? "null",
  ) ?? { rows: sample, reports: [] };
  if (!Array.isArray(initial.rows) || !Array.isArray(initial.reports))
    throw Error("Invalid workspace");
  if (invoke && !payload) await persist(initial);
  return initial;
}
function App({ initial }: { initial: Data }) {
  const [epoch, remount] = useState(0);
  const latest = React.useRef(initial);
  const original = React.useRef<Ticket | null>(null);
  const [data, set] = useState(initial);
  const [client, choose] = useState("");
  const [busy, lock] = useState(false);
  const [page, p] = useState(0),
    [filter, f] = useState(""),
    [search, q] = useState(""),
    [edit, e] = useState<Ticket | null>(null),
    [archive, a] = useState<Report | null>(null),
    [notes, n] = useState("");

  async function save(value: Data) {
    if (busy) return false;
    lock(true);
    try {
      await persist(value);
      latest.current = value;
      set(value);
      return true;
    } catch (err) {
      window.alert("Could not save. " + String(err));
      return false;
    } finally {
      lock(false);
    }
  }
  function go(i: number, status = "") {
    choose("");
    p(i);
    f(status);
    q("");
    a(null);
  }
  const rows = archive?.rows || data.rows;
  const open = rows.filter(
    (x) => !["Completed", "Cancelled"].includes(x.status),
  );
  const week = archive?.date || friday;
  const matches = (x: Ticket, s: string) =>
    !s ||
    (s === "Open"
      ? !["Completed", "Cancelled"].includes(x.status)
      : x.status === s);
  const visible = rows.filter(
    (x) =>
      (!client || client === x.customer) &&
      matches(x, filter) &&
      [x.id, x.title, x.customer, x.owner, x.note]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const pending = rows.filter(
    (x) => data.queue?.[caseKey(x)] === "Pending",
  ).length;
  const weekly = page === 2 || !!archive;
  const done = rows.filter(
    (x) =>
      x.status === "Completed" &&
      x.closed >= (archive?.start || start) &&
      x.closed <= week,
  );
  const overdue = (x: Ticket) =>
    x.due && x.due < day() && !["Cancelled", "Completed"].includes(x.status);
  const list =
    page === 5
      ? rows.filter((x) => /^(cr|change request)$/i.test(x.kind || ""))
      : weekly
        ? [...open, ...done]
        : page === 0
          ? open.filter((x) => x.priority === "High" || overdue(x) || !x.owner)
          : visible;
  const customers = Array.from(
    new Set([
      ...rows.map((x) => x.customer),
      ...(data.profiles || []).map((p) => p.name),
    ]),
  ).sort();
  let next = 101 + rows.length;
  while (rows.some((r) => r.id.toLowerCase() === "cf-" + next)) next++;
  const [compact, toggle] = useState(
    () => localStorage.getItem("compact") === "1",
  );
  const [expanded, expand] = useState(false);
  const [recent, touch] = useState<string[]>([]);
  function remember(c: string) {
    touch((prev) => [c, ...prev.filter((v) => v !== c)].slice(0, 50));
  }
  const grouped = new Map<string, { count: number; date: string }>();
  for (const x of open) {
    const item = grouped.get(x.customer) ?? { count: 0, date: "" };
    item.count++;
    for (const date of [x.opened, x.assigned, x.advised])
      if (date && date > item.date) item.date = date;
    grouped.set(x.customer, item);
  }
  const rank = (c: string) =>
    recent.includes(c) ? recent.indexOf(c) : Infinity;
  const ordered = Array.from(grouped.keys()).sort(
    (a, b) =>
      rank(a) - rank(b) ||
      grouped.get(b)!.date.localeCompare(grouped.get(a)!.date) ||
      a.localeCompare(b),
  );
  const high = open.filter((x) => x.priority === "High").length;
  return (
    <>
      <aside className={compact ? "rail" : ""}>
        <div className="brand">
          {!compact && (
            <strong>
              <Layers size={23} />
              CaseFlow
            </strong>
          )}
          <button
            title={compact ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!compact}
            onClick={() => {
              toggle(!compact);
              localStorage.setItem("compact", compact ? "0" : "1");
            }}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
        </div>
        {pages.map((name, i) => (
          <button
            key={name}
            aria-label={name}
            aria-current={page === i ? "page" : undefined}
            title={
              compact
                ? name
                : [
                    "View workload and urgent cases",
                    "Search cases and edit their details",
                    "Prepare meeting notes and save a weekly snapshot",
                    "Open or print a saved Friday review",
                    "Manage contact details and contract hours",
                    "Estimate work across ten activities",
                    "Scan all worksheets and correct flagged cases",
                    "Save a backup or recover an earlier workspace",
                    "Compare a workbook and save selected changes to a new copy",
                    "About CaseFlow and personal licensing",
                  ][i]
            }
            className={page === i ? "active" : ""}
            onClick={() => go(i)}
          >
            {React.createElement(icons[i], {
              size: 19,
              strokeWidth: 1.8,
              "aria-hidden": true,
            })}
            {!compact && name}
            {i === 8 && pending > 0 ? <sup data-count={pending} /> : null}
          </button>
        ))}
        <footer>
          {invoke ? "SQLite" : "Browser"} · Preview
          <br />
          {data.receipt ? "Local update recorded" : "No cloud connection"}
        </footer>
      </aside>
      <main>
        <header>
          <div>
            <small>
              {weekly ? "WEEK ENDING " + week : "SUPPORT OPERATIONS"}
            </small>
            <h1>{archive ? "Friday review" : pages[page]}</h1>
          </div>
          {page === 0 && (
            <button
              className="quick"
              title="Scan every customer sheet in one workbook"
              onClick={() => go(6)}
            >
              Import Excel
            </button>
          )}{" "}
          {page < 2 || page === 5 ? (
            <button
              className="primary"
              onClick={() => (
                (original.current = null),
                e({
                  createdHere: "yes",
                  id: "CF-" + next,
                  title: "",
                  customer: client,
                  kind: page === 5 ? "Change Request" : "Support",
                  opened: day(),
                  owner: "",
                  priority: "Medium",
                  status: "Pending",
                  note: "",
                  closed: "",
                })
              )}
            >
              ＋ New case
            </button>
          ) : archive ? (
            <button onClick={() => go(3)}>Back to archive</button>
          ) : null}
        </header>
        <div hidden={page !== 6}>
          <Importer key={epoch} data={data} save={save} busy={busy} />
        </div>
        {page === 9 ? (
          <About />
        ) : page === 8 ? (
          <ExcelCopy
            data={data}
            persist={(value) =>
              latest.current === data ? save(value) : Promise.resolve(false)
            }
          />
        ) : page === 7 ? (
          <Recovery
            data={data}
            busy={busy}
            restore={async (value) => {
              if (!(await save(value))) return false;
              remount((x) => x + 1);
              n("");
              return true;
            }}
          />
        ) : page === 4 ? (
          <Customers
            data={data}
            save={save}
            busy={busy}
            show={(c) => {
              go(1);
              remember(c);
              choose(c);
            }}
          />
        ) : page === 6 ? null : page === 3 && !archive ? (
          <section>
            <h2>Saved reviews</h2>
            {!data.reports.length &&
              "Save a snapshot in Friday review to see it here."}
            {data.reports.map((r, i) => (
              <p key={i}>
                <button onClick={() => a(r)}>
                  Week ending {r.date} · Saved {r.time} →
                </button>
              </p>
            ))}
          </section>
        ) : (
          <>
            {page !== 1 && page !== 5 && (
              <div className="cards">
                {["Open", ...states].map((s, i) => (
                  <button
                    title={
                      [
                        "All unfinished cases, including those waiting for a customer",
                        "Cases awaiting work or a quote",
                        "Work underway, including testing",
                        "Waiting for feedback or confirmation",
                        "All completed cases, regardless of date",
                        "Paused cases still counted as open",
                        "Cancelled cases are excluded from open and completed totals",
                      ][i]
                    }
                    disabled={!!archive}
                    key={s}
                    onClick={() => go(1, s)}
                  >
                    <i className={"c" + i} />
                    {s}
                    <b>{rows.filter((x) => matches(x, s)).length}</b>
                  </button>
                ))}
              </div>
            )}
            {page === 0 && (
              <div className="overview">
                <section>
                  <h2>Open cases by customer</h2>
                  {ordered.length > 5 && (
                    <div className="listTools">
                      Recent first · {ordered.length} customers
                      <button
                        aria-expanded={expanded}
                        onClick={() => expand(!expanded)}
                      >
                        {expanded ? "Show fewer" : "Show all " + ordered.length}
                      </button>
                    </div>
                  )}
                  <div className="bars">
                    {!open.length && "All caught up"}
                    {ordered.slice(0, expanded ? undefined : 5).map((c) => {
                      const count = grouped.get(c)!.count;
                      return (
                        <button
                          className="bar"
                          title={"Show open cases for " + c}
                          key={c}
                          onClick={() => {
                            go(1, "Open");
                            remember(c);
                            choose(c);
                          }}
                        >
                          {c}
                          <span>
                            <div
                              style={{
                                width: (100 * count) / open.length + "%",
                              }}
                            />
                          </span>
                          {count}
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className="brief">
                  <small>FRIDAY REVIEW · {friday}</small>
                  <h2>{done.length} completed this week</h2>
                  <p>
                    {high} high priority · {open.filter(overdue).length} overdue
                  </p>
                  <p>
                    {open.filter((x) => !x.owner).length} waiting for an owner
                  </p>
                  <button onClick={() => go(2)}>Prepare review →</button>
                </section>
              </div>
            )}
            {weekly && (
              <section>
                <h2>
                  {done.length} completed this week · {open.length} carried
                  forward
                </h2>
                <p>
                  {open.filter((t) => t.priority === "High").length} high
                  priority · {open.filter((t) => !t.owner).length} unassigned ·{" "}
                  {
                    open.filter(
                      (t) => t.due && t.due < (archive ? archive.date : day()),
                    ).length
                  }{" "}
                  past due {archive ? "at week end" : "today"}
                </p>
                {archive ? (
                  <p style={{ whiteSpace: "pre-wrap" }}>{archive.notes}</p>
                ) : (
                  <textarea
                    placeholder="Meeting decisions and follow-ups"
                    value={notes}
                    onChange={(ev) => n(ev.target.value)}
                  />
                )}
                {!archive && (
                  <button
                    title="Keep this week’s cases and notes in Archive for printing"
                    className="primary"
                    disabled={busy}
                    onClick={async () => {
                      const r = {
                        start,
                        date: friday,
                        rows,
                        notes,
                        time: new Date().toLocaleString(),
                      };
                      if (
                        !(await save({
                          ...data,
                          reports: [r, ...data.reports],
                        }))
                      )
                        return;
                      go(3);
                      a(r);
                      n("");
                    }}
                  >
                    Save snapshot
                  </button>
                )}{" "}
                {archive && (
                  <button onClick={() => window.print()}>
                    Print / Save PDF
                  </button>
                )}
              </section>
            )}
            <section>
              <h2>
                {page === 0
                  ? "Needs attention"
                  : weekly
                    ? "Weekly case list"
                    : "Cases"}{" "}
                ({list.length}){" "}
                {page === 0 && (
                  <button
                    className="help"
                    aria-label="Why are cases listed here?"
                    data-tip="Open cases appear here if they are high priority, overdue or unassigned."
                  >
                    ?
                  </button>
                )}
              </h2>
              {page === 1 && (
                <>
                  <input
                    placeholder="Search cases…"
                    value={search}
                    onChange={(ev) => q(ev.target.value)}
                  />{" "}
                  <select
                    aria-label="Customer"
                    value={client}
                    onChange={(ev) => choose(ev.target.value)}
                  >
                    <option value="">All customers</option>
                    {customers.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>{" "}
                  <select value={filter} onChange={(ev) => f(ev.target.value)}>
                    <option value="">All statuses</option>
                    {["Open", ...states].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </>
              )}
              <table>
                <thead>
                  <tr>
                    {[
                      "ID",
                      "Case",
                      "Customer",
                      "Owner",
                      "Priority",
                      "Status",
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.map((x) => (
                    <tr
                      key={caseKey(x)}
                      onClick={() => {
                        if (!archive) {
                          remember(x.customer);
                          original.current = x;
                          e(x);
                        }
                      }}
                    >
                      <td>
                        <button disabled={!!archive}>{x.id}</button>
                      </td>
                      <td>
                        <span
                          className={archive ? "caseTitle" : "caseTitle clip"}
                          title={x.title}
                        >
                          {x.title}
                        </span>
                        {x.estimate && (
                          <div>Estimated {total(x.estimate)} h</div>
                        )}
                        <div>{x.note}</div>
                        {x.due && (
                          <div className={!archive && overdue(x) ? "late" : ""}>
                            Due {x.due}
                          </div>
                        )}
                        {x.hours && <div>{x.hours} h</div>}
                      </td>
                      <td>{x.customer}</td>
                      <td>{x.owner || "Unassigned"}</td>
                      <td
                        style={{
                          color: x.priority === "High" ? "#bf4637" : "",
                        }}
                      >
                        {x.priority}
                      </td>
                      <td>
                        <i className={"c" + (states.indexOf(x.status) + 1)} />
                        {x.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!list.length && <p>No matching cases.</p>}
              {page === 0 && (
                <button onClick={() => go(1)}>View all cases →</button>
              )}
            </section>
          </>
        )}
      </main>
      {edit && (
        <dialog
          className="editor"
          aria-labelledby="caseHeading"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(ev) => {
            if (busy) ev.preventDefault();
            else e(null);
          }}
        >
          <form
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!edit.title.trim()) return alert("Enter a case title.");
              const old = original.current;
              if (rows.some((x) => x !== old && caseKey(x) === caseKey(edit)))
                return alert("That case ID already exists for this customer.");
              const item = {
                ...edit,
                customer: edit.customer.trim(),
                history: [
                  ...(edit.history || []),
                  new Date().toLocaleString() +
                    " · " +
                    (old
                      ? Object.keys(edit)
                          .filter((k) => k !== "history" && old[k] !== edit[k])
                          .map(
                            (k) =>
                              k +
                              " · " +
                              (old[k] || "—") +
                              " → " +
                              (edit[k] || "—"),
                          )
                          .join("; ") || "Saved"
                      : "Created · " + edit.status),
                ],
                closed:
                  edit.status === "Completed"
                    ? edit.closed || (old?.status === "Completed" ? "" : day())
                    : "",
              };
              if (
                !(await save({
                  ...data,
                  queue: {
                    ...data.queue,
                    ...(old ? { [caseKey(old)]: "" } : {}),
                    [caseKey(item)]: "Pending",
                  },
                  rows: old
                    ? rows.map((x) => (x === old ? item : x))
                    : [item, ...rows],
                }))
              )
                return;
              remember(item.customer);
              e(null);
            }}
          >
            <div className="formTop">
              <h2 id="caseHeading">
                {original.current ? "Case details" : "New case"} · {edit.id}
              </h2>
              <button
                type="button"
                disabled={busy}
                aria-label="Close case form"
                title="Close without saving (Esc)"
                onClick={() => e(null)}
              >
                <X size={19} />
              </button>
            </div>
            <div className="fields">
              <p className="wide guide">
                Case title and customer are required. Use the customer’s Excel
                sheet name for workbook updates.
              </p>
              {(
                [
                  "title",
                  "customer",
                  "owner",
                  "priority",
                  "status",
                  "due",
                  "hours",
                  "kind",
                  "unit",
                  "opened",
                  "openedBy",
                  "assigned",
                  "advised",
                  ...(edit.status === "Completed" ? ["closed" as const] : []),
                  "opportunity",
                  "action",
                  "comments",
                  "note",
                ] as const
              ).map((k) => (
                <React.Fragment key={k}>
                  {k === "kind" && (
                    <h3 className="wide">Classification & dates</h3>
                  )}
                  {k === "action" && (
                    <h3 className="wide">Resolution & follow-up</h3>
                  )}
                  <label
                    className={["title", "note"].includes(k) ? "wide" : ""}
                  >
                    {(
                      {
                        due: "Due date",
                        hours: "Effort (hours)",
                        note: "Next action",
                        title: "Case title",
                        customer: "Customer",
                        owner: "Owner",
                        priority: "Priority",
                        status: "Status",
                        comments: "Comments",
                        kind: "Case type",
                        unit: "Business unit",
                        opened: "Opened on",
                        openedBy: "Opened by",
                        assigned: "Assigned on",
                        advised: "Advised date",
                        closed: "Finished date",
                        opportunity: "Opportunity ID",
                        action: "Corrective action",
                      } as Record<string, string>
                    )[k] || k}
                    {(["title", "action", "comments", "note"] as const).some(
                      (field) => field === k,
                    ) ? (
                      <textarea
                        required={k === "title"}
                        rows={k === "title" ? 4 : 3}
                        placeholder={
                          {
                            title:
                              "Describe the issue and its impact. You can paste multiple lines from Excel.",
                            action: "What was done to resolve the issue?",
                            comments: "Add context or customer feedback",
                            note: "Who should follow up, and by when?",
                          }[k]
                        }
                        value={edit[k] ?? ""}
                        onChange={(ev) => e({ ...edit, [k]: ev.target.value })}
                      />
                    ) : ["priority", "status"].includes(k) ? (
                      <select
                        value={edit[k] ?? ""}
                        onChange={(ev) => e({ ...edit, [k]: ev.target.value })}
                      >
                        {(k === "status"
                          ? states
                          : ["High", "Medium", "Low"]
                        ).map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={
                          [
                            "due",
                            "opened",
                            "assigned",
                            "advised",
                            "closed",
                          ].includes(k)
                            ? "date"
                            : k === "hours"
                              ? "number"
                              : "text"
                        }
                        min={k === "hours" ? 0 : undefined}
                        step="any"
                        placeholder={
                          (
                            {
                              customer: "Choose or enter a customer",
                              owner: "Person responsible",
                              hours: "e.g. 1.5",
                            } as Record<string, string>
                          )[k]
                        }
                        list={
                          k === "kind"
                            ? "types"
                            : k === "customer" || k === "owner"
                              ? k
                              : undefined
                        }
                        required={["title", "customer"].includes(k)}
                        pattern={
                          ["title", "customer"].includes(k)
                            ? ".*\\S.*"
                            : undefined
                        }
                        value={edit[k] ?? ""}
                        onChange={(ev) => e({ ...edit, [k]: ev.target.value })}
                      />
                    )}
                  </label>
                </React.Fragment>
              ))}
              {(["customer", "owner"] as const).map((field) => (
                <datalist key={field} id={field}>
                  {(field === "customer"
                    ? customers
                    : Array.from(new Set(rows.map((r) => r[field])))
                  ).map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              ))}
              <datalist id="types">
                {["Support", "Change Request", "Bug", "Enquiry"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </datalist>
              {/^(cr|change request)$/i.test(edit.kind || "") && (
                <details open>
                  <summary>Estimated effort · {total(edit.estimate)} h</summary>
                  {steps.map((step, i) => (
                    <label key={step}>
                      {step}
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={edit.estimate?.[i] || ""}
                        onChange={(ev) => {
                          const estimate = steps.map((_, j) =>
                            i === j
                              ? ev.target.value
                              : edit.estimate?.[j] || "",
                          );
                          e({ ...edit, estimate });
                        }}
                      />
                    </label>
                  ))}
                </details>
              )}
              <details>
                <summary>Activity history</summary>
                {edit.history?.map((h, i) => (
                  <p key={i}>{h}</p>
                ))}
              </details>
            </div>
            <div className="formActions">
              <button disabled={busy} type="button" onClick={() => e(null)}>
                Cancel
              </button>{" "}
              <button disabled={busy} className="primary">
                Save case
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
load()
  .then((initial) => root.render(<App initial={initial} />))
  .catch((err) =>
    root.render(<section>Could not open the workspace. {String(err)}</section>),
  );
