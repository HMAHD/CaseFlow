import { upgradeWorkspace } from "./workspace-upgrade";
import { pages, Page, Tab } from "./navigation";
import { Keyboard } from "lucide-react";
import { ShortcutHelp, useShortcuts } from "./shortcuts";
import {
  connectionStatus,
  hasIntent,
  caseStatus,
  needsReview,
  linkInfo,
  disconnectLink,
  pauseLink,
  queueAfterEdit,
} from "./workbook-state";
import { Connections } from "./connections";
import { Actions, Exports, type Action } from "./meeting";
import { Executive } from "./summary";
import { record } from "./storage";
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
import { ExcelCopy, autoUpdate, workbookFields } from "./excel-copy";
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
const key = "caseflow-preview-v1";

function day(delta = 0, base?: string) {
  const d = base ? new Date(base + "T12:00:00") : new Date();
  d.setDate(d.getDate() + delta);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

export type Ticket = {
  id: string;
  title: string;
  customer: string;
  owner: string;
  status: string;
  priority: string;
  note: string;
  closed: string;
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
  transitions?: {
    from: string;
    to: string;
    at: string;
    date: string;
    previousClosed: string;
    closed: string;
  }[];
  createdHere?: string;
  excelLink?: string;
};
export type Report = {
  actions?: Action[];
  previous?: number;
  reopened?: number;
  start: string;
  date: string;
  rows: Ticket[];
  notes: string;
  time: string;
  asOf?: string;
};
export type Data = {
  previousWrites?: { name: string; time: string; backup: string }[];
  receipt?: { name: string; hash: string; backup: string; time: string };
  queue?: Record<string, string>;
  mappings?: Record<string, Record<string, string>>;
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
  } else {
    await record("workspace", payload);
    localStorage.removeItem(key);
  }
}
async function load() {
  const [version, payload] = invoke
    ? await invoke("load_workspace")
    : [0, await record("workspace")];
  revision = version;
  const initial = JSON.parse(
    payload ?? localStorage.getItem(key) ?? "null",
  ) ?? { rows: [], reports: [] };
  if (!Array.isArray(initial.rows) || !Array.isArray(initial.reports))
    throw Error("Invalid workspace");

  return initial;
}
function App({
  initial,
  device,
}: {
  initial: Data;
  device?: [string, string | null];
}) {
  const [today, tick] = useState(day());
  React.useEffect(() => {
    const refresh = () => tick(day());
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const offset = (12 - new Date(today + "T12:00:00").getDay()) % 7;
  const friday = day(offset, today),
    start = day(offset - 6, today);
  const draftKey = "review-" + friday;
  const [drafts, updateDrafts] = useState<Record<string, string>>({});
  function currentReport() {
    return latest.current.reports.find((r) => r.date === friday);
  }
  const getNotes = () =>
    drafts[draftKey] ??
    localStorage.getItem(draftKey) ??
    currentReport()?.notes ??
    "";
  function n(text: string) {
    updateDrafts((prev) => ({ ...prev, [draftKey]: text }));
    try {
      if (text) localStorage.setItem(draftKey, text);
      else localStorage.removeItem(draftKey);
    } catch {
      alert("Could not store the draft. Save a snapshot before leaving.");
    }
  }
  const [epoch, remount] = useState(0);
  const latest = React.useRef(initial);
  const original = React.useRef<Ticket | null>(null);
  const [data, set] = useState(initial);
  const notes = getNotes();
  const [client, choose] = useState("");
  const [busy, lock] = useState(false);
  const [page, p] = useState(0),
    [filter, f] = useState(""),
    [search, q] = useState(""),
    [edit, e] = useState<Ticket | null>(null),
    [archive, a] = useState<Report | null>(null);

  const [workingExcel, excelBusy] = useState(false);
  const saving = React.useRef(false);
  React.useEffect(() => {
    function warnDuringSave(event: BeforeUnloadEvent) {
      if (!saving.current && !workingExcel) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warnDuringSave);
    return () => window.removeEventListener("beforeunload", warnDuringSave);
  }, [workingExcel]);
  const baseline = React.useRef<Ticket | null>(null);
  function openEditor(ticket: Ticket) {
    baseline.current = ticket;
    e(ticket);
  }
  function dismiss() {
    if (
      !busy &&
      (JSON.stringify(edit) === JSON.stringify(baseline.current) ||
        confirm("Discard your unsaved case changes?"))
    )
      e(null);
  }
  const [, refresh] = React.useReducer((i: number) => i + 1, 0);
  const [syncNotice, notice] = useState("");
  async function save(value: Data, pair?: [Ticket, Ticket]) {
    if (saving.current || latest.current !== data) return false;
    saving.current = true;
    lock(true);
    try {
      await persist(value);
      latest.current = value;
      set(value);
      const approved = linkInfo();
      if (invoke && pair && approved) {
        try {
          await autoUpdate(value, pair[0], pair[1], async (next) => {
            await persist(next);
            latest.current = next;
            set(next);
          });
          notice(
            "Local workbook updated. Check OneDrive and SharePoint delivery.",
          );
        } catch (err) {
          const paused = pauseLink(approved);
          notice(
            (paused
              ? "Case saved. Automatic updates paused. Open Excel copy. "
              : "Case saved. Workbook link changed. Check Excel copy. ") +
              String(err),
          );
        }
      }
      return true;
    } catch (err) {
      window.alert("Could not save. " + String(err));
      return false;
    } finally {
      saving.current = false;
      lock(false);
    }
  }
  const [initialTab, setInitialTab] = useState(Tab.connection);
  const [visit, revisit] = React.useReducer((n) => n + 1, 0);

  function go(i: number, status = "", tab = Tab.connection) {
    if (saving.current || workingExcel) return;
    if (i === Page.settings) revisit();
    setInitialTab(tab);
    window.scrollTo(0, 0);

    choose("");
    prioritize("");
    turn(0);
    showAll(false);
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
  const prior = data.reports.find((r) => r.date === day(-7, friday));
  const previous = archive
    ? archive.previous
    : prior?.rows.filter((t) => !["Completed", "Cancelled"].includes(t.status))
        .length;
  const reopened = archive
    ? archive.reopened
    : rows.reduce(
        (count, t) =>
          count +
          (t.transitions || []).filter(
            (e) =>
              e.from === "Completed" &&
              e.to !== "Completed" &&
              e.date >= start &&
              e.date <= today,
          ).length,
        0,
      );
  const actionKey = "actions-" + friday;
  const [pendingActions, updateActions] = useState<Record<string, Action[]>>(
    {},
  );
  const actions = archive
    ? archive.actions || []
    : (pendingActions[actionKey] ??
      JSON.parse(localStorage.getItem(actionKey) || "null") ??
      currentReport()?.actions ??
      data.reports
        .find((r) => r.date < friday)
        ?.actions?.filter((a) => !a.done) ??
      []);
  function setActions(items: Action[]) {
    updateActions((old) => ({ ...old, [actionKey]: items }));
    try {
      localStorage.setItem(actionKey, JSON.stringify(items));
    } catch {
      alert("Draft storage full. Save a snapshot before leaving.");
    }
  }

  const matches = (x: Ticket, s: string) =>
    !s ||
    (s === "Open"
      ? !["Completed", "Cancelled"].includes(x.status)
      : x.status === s);
  const [priority, prioritize] = useState("");
  const [order, sort] = useState({ field: "", direction: 1 });
  const [offsetPage, turn] = useState(0);
  const [showAttention, showAll] = useState(false);
  const [savedView, storeView] = useState(() =>
    localStorage.getItem("caseView"),
  );
  React.useEffect(
    () => turn(0),
    [client, filter, search, priority, order, page],
  );
  const visible = rows.filter(
    (x) =>
      (!client || client === x.customer) &&
      matches(x, filter) &&
      (!priority || x.priority === priority) &&
      [
        x.id,
        x.title,
        x.customer,
        x.owner,
        x.note,
        x.kind,
        x.status,
        x.priority,
        x.unit,
        x.opportunity,
        x.openedBy,
        x.action,
        x.comments,
        x.opened,
        x.closed,
        x.due,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const pending = data.rows.filter((x) =>
    needsReview(data.queue?.[caseKey(x)]),
  ).length;
  const statusText = workingExcel
    ? "Working with Excel…"
    : busy
      ? "Saving…"
      : connectionStatus(pending);
  const weekly = page === 2 || !!archive;
  const previewing = !!archive && page === 2;
  const draft = page === 2;
  const report: Report = archive ?? {
    actions,
    previous,
    reopened,
    start,
    date: friday,
    asOf: today,
    rows,
    notes,
    time: "",
  };
  const done = rows.filter(
    (x) =>
      x.status === "Completed" &&
      x.closed >= (archive?.start || start) &&
      x.closed <= (archive?.asOf || (archive ? week : today)),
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
  const fields = ["id", "title", "customer", "owner", "priority", "status"];
  if (page === 1 && order.field) {
    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });
    visible.sort(
      (a, b) =>
        order.direction *
        (order.field === "priority"
          ? ["High", "Medium", "Low"].indexOf(a.priority) -
            ["High", "Medium", "Low"].indexOf(b.priority)
          : collator.compare(a[order.field] || "", b[order.field] || "")),
    );
  }
  const current = Math.min(
    offsetPage,
    Math.max(0, Math.ceil(list.length / 50) - 1),
  );
  const displayed =
    page === 1
      ? list.slice(current * 50, current * 50 + 50)
      : page === 0 && !showAttention
        ? list.slice(0, 8)
        : list;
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
  const [detail, includeDetail] = useState(false);
  const [expanded, expand] = useState(false);
  const [recent, touch] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("recentCustomers") || "[]"),
  );
  function remember(c: string) {
    const next = [c, ...recent.filter((v) => v !== c)].slice(0, 50);
    touch(next);
    try {
      localStorage.setItem("recentCustomers", JSON.stringify(next));
    } catch {}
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
  const [help, setHelp] = useState(false);
  const findRef = React.useRef<HTMLInputElement>(null);
  const newRef = React.useRef<HTMLButtonElement>(null);
  const editorRef = React.useRef<HTMLFormElement>(null);
  useShortcuts((key) => {
    if (busy || workingExcel) return;
    if (key === "/") {
      setHelp(!help);
      return;
    }
    if (key === "s") {
      editorRef.current?.requestSubmit();
      return;
    }
    if (key === "enter") {
      newRef.current?.click();
      return;
    }
    if (key === "k") {
      go(Page.cases);
      requestAnimationFrame(() => findRef.current?.focus());
    }
  });
  React.useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (
        !event.key ||
        ["writeIntent", "autoWorkbook", "linkIssue"].includes(event.key)
      )
        refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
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
            disabled={workingExcel || busy}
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
                    "Excel, SharePoint and personal licensing",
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
            {i === Page.excel && pending > 0 ? (
              <sup data-count={pending} />
            ) : null}
          </button>
        ))}
        <button
          className="linkState"
          title={statusText + " · Excel & SharePoint settings"}
          aria-label={"Workbook status · " + statusText}
          onClick={() => go(Page.settings)}
        >
          <i
            className={
              statusText === "Workbook linked"
                ? "good"
                : statusText === "Disconnected"
                  ? ""
                  : "check"
            }
          />
          {!compact && <span role="status">{statusText}</span>}
        </button>
        <button
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts"
          onClick={() => setHelp(true)}
        >
          <Keyboard size={18} />
          {!compact && "Shortcuts"}
        </button>
        <footer>{invoke ? "SQLite · Personal" : "Browser · Preview"}</footer>
      </aside>
      <main className={weekly && (!archive || !detail) ? "summaryOnly" : ""}>
        {weekly && (
          <Executive
            draft={draft}
            open={open}
            done={done.length}
            date={week}
            asOf={report.asOf || week}
            notes={report.notes}
            unknown={
              rows.filter((t) => t.status === "Completed" && !t.closed).length
            }
          />
        )}
        {hasIntent() && page !== Page.excel && (
          <section role="alert">
            An Excel update needs verification. Open Excel copy and check the
            workbook before retrying.
          </section>
        )}
        {syncNotice && (
          <section role="status" className="syncNotice">
            {syncNotice} <button onClick={() => notice("")}>Dismiss</button>
          </section>
        )}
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
              onClick={() => go(Page.importExcel)}
            >
              Import Excel
            </button>
          )}{" "}
          {page < 2 || page === 5 ? (
            <button
              className="primary"
              ref={newRef}
              aria-keyshortcuts="Control+Enter Meta+Enter"
              onClick={() => (
                (original.current = null),
                openEditor({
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
          ) : previewing ? (
            <button onClick={() => go(2)}>Back to draft</button>
          ) : archive ? (
            <button onClick={() => go(3)}>Back to archive</button>
          ) : null}
        </header>
        {page === 0 && invoke && !data.rows.length && !linkInfo() && (
          <section className="picker">
            <div>
              <h2>Set up your workbook</h2>Start with OneDrive and a practice
              copy.
            </div>
            <button onClick={() => go(Page.settings, "", Tab.setup)}>
              Set up Excel &amp; SharePoint
            </button>
          </section>
        )}
        <div hidden={page !== Page.importExcel}>
          <Importer key={epoch} data={data} save={save} busy={busy} />
        </div>
        {page === Page.settings ? (
          <Connections
            key={visit}
            initialTab={initialTab}
            device={device}
            data={data}
            pending={pending}
            go={go}
            refresh={refresh}
          />
        ) : page === Page.excel ? (
          <ExcelCopy
            onBusy={excelBusy}
            refresh={refresh}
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
              try {
                await record("import", null);
              } catch {
                alert(
                  "Restored. Clear the old import review before importing.",
                );
              }
              disconnectLink();
              localStorage.removeItem("setupStep");
              notice("");
              localStorage.removeItem("caseView");
              storeView(null);
              touch([]);
              localStorage.removeItem("recentCustomers");
              for (const key of Object.keys(localStorage))
                if (/^(review|actions)-\d{4}-/.test(key))
                  localStorage.removeItem(key);
              updateActions({});
              updateDrafts({});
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
              go(Page.cases);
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
                <button
                  onClick={() => {
                    includeDetail(false);
                    a(r);
                  }}
                >
                  Week ending {r.date} · Revision{" "}
                  {
                    data.reports.slice(i).filter((v) => v.date === r.date)
                      .length
                  }{" "}
                  · Saved {r.time} →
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
                <div className="reviewBar">
                  <div>
                    <h2>
                      {previewing
                        ? "Report preview"
                        : archive
                          ? "Saved report"
                          : "Weekly report"}
                    </h2>
                    <p>
                      {draft
                        ? "Draft · Exports reflect this draft. Save snapshot to keep a revision in Archive."
                        : "Saved " + report.time}
                    </p>
                  </div>
                  {!archive && (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => {
                        includeDetail(false);
                        a(report);
                        window.scrollTo(0, 0);
                      }}
                    >
                      View report
                    </button>
                  )}
                  <Exports
                    key={archive ? "view" : "edit"}
                    draft={draft}
                    report={report}
                    open={open}
                    done={done}
                  />
                  <button
                    title={
                      archive
                        ? "Print the summary or include details"
                        : "Print summary. Use View report for full details."
                    }
                    onClick={() => window.print()}
                  >
                    Print / Save PDF
                  </button>
                  {archive && (
                    <label className="printOption">
                      <input
                        type="checkbox"
                        checked={detail}
                        onChange={(ev) => includeDetail(ev.target.checked)}
                      />
                      Include full notes and weekly case list
                    </label>
                  )}
                </div>
                {previewing && (
                  <h2 className="draftLabel">Draft · Not archived</h2>
                )}
                <h2>
                  {done.length} completed this week · {open.length} carried
                  forward
                </h2>
                <p>
                  {open.filter((t) => t.priority === "High").length} high
                  priority · {open.filter((t) => !t.owner).length} unassigned ·{" "}
                  {
                    open.filter(
                      (t) =>
                        t.due &&
                        t.due < (archive?.asOf || archive?.date || today),
                    ).length
                  }{" "}
                  past due{" "}
                  {archive
                    ? "as of " + (archive.asOf || archive.date)
                    : "today"}
                </p>
                <p>
                  {
                    rows.filter((t) => t.status === "Completed" && !t.closed)
                      .length
                  }{" "}
                  completed without a finish date · excluded from weekly totals
                </p>
                <p>
                  {previous === undefined
                    ? "No previous Friday comparison"
                    : (open.length - previous > 0 ? "+" : "") +
                      (open.length - previous) +
                      " open vs last Friday"}{" "}
                  · {reopened ?? "Unknown"} recorded reopenings
                </p>
                <Actions
                  key={archive ? "report" : actionKey}
                  items={actions}
                  rows={rows}
                  disabled={busy}
                  set={archive ? undefined : setActions}
                />
                {archive ? (
                  <p style={{ whiteSpace: "pre-wrap" }}>{archive.notes}</p>
                ) : (
                  <textarea
                    disabled={busy}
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
                      if (day() !== today) {
                        tick(day());
                        return alert(
                          "The date changed. Review the updated totals before saving.",
                        );
                      }
                      if (
                        actions.some(
                          (a) =>
                            !a.issue.trim() ||
                            !a.decision.trim() ||
                            !a.owner.trim() ||
                            !a.due,
                        )
                      )
                        return alert(
                          "Complete each action’s topic, decision, owner and follow-up date before saving.",
                        );
                      const r = {
                        ...report,
                        rows: rows.map(
                          ({
                            excelLink,
                            history,
                            transitions,
                            createdHere,
                            ...row
                          }) => row,
                        ),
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
                      includeDetail(false);
                      a(r);
                      localStorage.removeItem(actionKey);
                      localStorage.removeItem(draftKey);
                    }}
                  >
                    Save snapshot
                  </button>
                )}{" "}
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
                    ref={findRef}
                    aria-label="Search cases"
                    aria-keyshortcuts="Control+k Meta+k"
                    placeholder="Search cases…"
                    value={search}
                    onChange={(ev) => q(ev.target.value)}
                  />{" "}
                  <select
                    aria-label="Customer"
                    value={client}
                    onChange={(ev) => {
                      choose(ev.target.value);
                      if (ev.target.value) remember(ev.target.value);
                    }}
                  >
                    <option value="">All customers</option>
                    {customers.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>{" "}
                  <select
                    aria-label="Case status"
                    value={filter}
                    onChange={(ev) => f(ev.target.value)}
                  >
                    <option value="">All statuses</option>
                    {["Open", ...states].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Case priority"
                    value={priority}
                    onChange={(ev) => prioritize(ev.target.value)}
                  >
                    <option value="">All priorities</option>
                    {["High", "Medium", "Low"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <div className="caseTools">
                    <button
                      onClick={() => {
                        const v = JSON.stringify({
                          client,
                          filter,
                          search,
                          priority,
                          order,
                        });
                        localStorage.setItem("caseView", v);
                        storeView(v);
                      }}
                    >
                      Save view
                    </button>
                    {savedView && (
                      <button
                        onClick={() => {
                          const v = JSON.parse(savedView);
                          choose(v.client);
                          f(v.filter);
                          q(v.search);
                          prioritize(v.priority);
                          sort(v.order);
                        }}
                      >
                        Load saved view
                      </button>
                    )}
                    <button
                      onClick={() => {
                        go(Page.cases);
                        sort({ field: "", direction: 1 });
                      }}
                    >
                      Reset filters
                    </button>
                    {list.length > 50 && (
                      <>
                        <button
                          disabled={!current}
                          onClick={() => turn(current - 1)}
                        >
                          Previous
                        </button>
                        <span>
                          {current * 50 + 1}–
                          {Math.min((current + 1) * 50, list.length)} of{" "}
                          {list.length}
                        </span>
                        <button
                          disabled={(current + 1) * 50 >= list.length}
                          onClick={() => turn(current + 1)}
                        >
                          Next
                        </button>
                      </>
                    )}
                  </div>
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
                    ].map((s, i) => (
                      <th
                        key={s}
                        aria-sort={
                          page === 1 && order.field === fields[i]
                            ? order.direction === 1
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                      >
                        {page === 1 ? (
                          <button
                            title={"Sort by " + s}
                            onClick={() =>
                              sort({
                                field: fields[i],
                                direction:
                                  order.field === fields[i]
                                    ? -order.direction
                                    : 1,
                              })
                            }
                          >
                            {s}{" "}
                            {order.field === fields[i]
                              ? order.direction === 1
                                ? "↑"
                                : "↓"
                              : "↕"}
                          </button>
                        ) : (
                          s
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayed.map((x) => (
                    <tr
                      key={caseKey(x)}
                      onClick={() => {
                        if (!archive) {
                          remember(x.customer);
                          original.current = x;
                          openEditor(x);
                        }
                      }}
                    >
                      <td>
                        <button disabled={!!archive}>{x.id}</button>
                        {!archive && (
                          <div
                            className={
                              "excelBadge " +
                              (needsReview(data.queue?.[caseKey(x)])
                                ? "needsReview"
                                : "")
                            }
                            title="Local workbook state. Confirm cloud delivery separately in SharePoint."
                          >
                            {caseStatus(x, data.queue?.[caseKey(x)])}
                          </div>
                        )}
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
              {page === 0 && list.length > 8 && (
                <button onClick={() => showAll(!showAttention)}>
                  {showAttention
                    ? "Show fewer cases"
                    : "Show all " + list.length + " needing attention"}
                </button>
              )}
              {!list.length && <p>No matching cases.</p>}
              {page === 0 && (
                <button onClick={() => go(1)}>View all cases →</button>
              )}
            </section>
          </>
        )}
      </main>
      {help && <ShortcutHelp close={() => setHelp(false)} />}
      {edit && (
        <dialog
          className="editor"
          aria-labelledby="caseHeading"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(ev) => {
            ev.preventDefault();
            dismiss();
          }}
        >
          <form
            ref={editorRef}
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!edit.title.trim()) return alert("Enter a case title.");
              const old = original.current;
              if (old && JSON.stringify(old) === JSON.stringify(edit)) {
                e(null);
                return;
              }
              if (old?.excelLink && old.customer !== edit.customer)
                return alert(
                  "Keep the original linked customer so Excel can locate this row.",
                );
              const closed =
                edit.status === "Completed"
                  ? edit.closed || (old?.status === "Completed" ? "" : day())
                  : "";
              if (old?.closed && edit.status === "Completed" && !closed)
                return alert("Keep a finish date for this completed case.");
              if (closed > day())
                return alert("The finish date cannot be in the future.");
              if (
                edit.opened &&
                [edit.assigned, edit.due, closed].some(
                  (v) => v && v < edit.opened!,
                )
              )
                return alert(
                  "Assigned, due and finish dates must be on or after opening.",
                );
              if (closed && edit.assigned && closed < edit.assigned)
                return alert("The finish date precedes assignment.");
              const transitions = [...(old?.transitions || [])];
              if (old?.status !== edit.status || old.closed !== closed)
                transitions.push({
                  from: old?.status || "",
                  to: edit.status,
                  at: new Date().toISOString(),
                  date: day(),
                  previousClosed: old?.closed || "",
                  closed,
                });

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
                closed,
                transitions,
              };
              if (
                !(await save(
                  {
                    ...data,
                    queue: {
                      ...data.queue,
                      ...(old ? { [caseKey(old)]: "" } : {}),
                      [caseKey(item)]: queueAfterEdit(item, workbookFields),
                    },
                    rows: old
                      ? rows.map((x) => (x === old ? item : x))
                      : [item, ...rows],
                  },
                  old?.excelLink &&
                    queueAfterEdit(item, workbookFields) === "Pending"
                    ? [old, item]
                    : undefined,
                ))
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
                onClick={dismiss}
              >
                <X size={19} />
              </button>
            </div>
            <div className="fields" inert={busy}>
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
                        readOnly={
                          k === "customer" && !!original.current?.excelLink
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
              <button disabled={busy} type="button" onClick={dismiss}>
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
  .then(async (initial) => {
    const device = invoke
      ? await invoke("licence_status").catch(() => ["", null])
      : undefined;
    if (device && !device[1]) {
      root.render(
        <div className="activation">
          <About device={device} />
          <Recovery
            locked
            busy={false}
            data={initial}
            restore={async () => false}
          />
        </div>,
      );
    } else {
      const clean = await upgradeWorkspace(initial, caseKey);
      if (clean !== initial) {
        // Persist through the normal revision check and desktop recovery history.
        await persist(clean);
        const retained = new Set([
          ...clean.rows.map((t) => t.customer),
          ...(clean.profiles ?? []).map((p) => p.name),
        ]);
        const removed = new Set(
          initial.rows
            .map((t: Ticket) => t.customer)
            .filter((name: string) => !retained.has(name)),
        );
        try {
          const recent = JSON.parse(
            localStorage.getItem("recentCustomers") ?? "[]",
          );
          if (Array.isArray(recent))
            localStorage.setItem(
              "recentCustomers",
              JSON.stringify(recent.filter((name) => !removed.has(name))),
            );
          const view = JSON.parse(localStorage.getItem("caseView") ?? "null");
          if (view && removed.has(view.client))
            localStorage.setItem(
              "caseView",
              JSON.stringify({ ...view, client: "" }),
            );
        } catch {
          /* Preferences must not block the upgraded workspace. */
        }
      }
      root.render(<App initial={clean} device={device} />);
    }
  })
  .catch((err) =>
    root.render(<section>Could not open the workspace. {String(err)}</section>),
  );
