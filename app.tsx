import React, { useState } from "react";
import { createRoot } from "react-dom/client";
const states = ["Pending", "In progress", "Waiting", "Completed"];
const pages = ["Overview", "All cases", "Friday review", "Archive"];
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
type Ticket = (typeof sample)[number];
type Report = {
  start: string;
  date: string;
  rows: Ticket[];
  notes: string;
  time: string;
};
type Data = { rows: Ticket[]; reports: Report[] };
function App() {
  const [data, set] = useState<Data>(
    () =>
      JSON.parse(localStorage.getItem(key) || "null") || {
        rows: sample,
        reports: [],
      },
  );
  const [page, p] = useState(0),
    [filter, f] = useState(""),
    [search, q] = useState(""),
    [edit, e] = useState<Ticket | null>(null),
    [archive, a] = useState<Report | null>(null),
    [notes, n] = useState("");
  function save(value: Data) {
    localStorage.setItem(key, JSON.stringify(value));
    set(value);
  }
  function go(i: number, status = "") {
    p(i);
    f(status);
    q("");
    a(null);
  }
  const rows = archive?.rows || data.rows;
  const open = rows.filter((x) => x.status !== states[3]);
  const week = archive?.date || friday;
  const matches = (x: Ticket, s: string) =>
    !s || (s === "Open" ? x.status !== states[3] : x.status === s);
  const visible = rows.filter(
    (x) =>
      matches(x, filter) &&
      [x.id, x.title, x.customer, x.owner, x.note]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const weekly = page === 2 || !!archive;
  const done = rows.filter(
    (x) => x.closed >= (archive?.start || start) && x.closed <= week,
  );
  const list = weekly
    ? [...open, ...done]
    : page === 0
      ? open.filter((x) => x.priority === "High")
      : visible;
  return (
    <>
      <aside>
        <strong>◩　CaseFlow</strong>
        <small>WORKSPACE</small>
        {pages.map((name, i) => (
          <button
            key={name}
            className={page === i ? "active" : ""}
            onClick={() => go(i)}
          >
            {name}
          </button>
        ))}
        <footer>
          Preview · Sample data
          <br />
          SharePoint disconnected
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
          {page < 2 ? (
            <button
              className="primary"
              onClick={() =>
                e({
                  id: "CF-" + (101 + rows.length),
                  title: "",
                  customer: "",
                  owner: "",
                  priority: "Medium",
                  status: "Pending",
                  note: "",
                  closed: "",
                })
              }
            >
              ＋ New case
            </button>
          ) : archive ? (
            <button onClick={() => go(3)}>Back to archive</button>
          ) : null}
        </header>
        {page === 3 && !archive ? (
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
            {page !== 1 && (
              <div className="cards">
                {["Open", ...states].map((s, i) => (
                  <button disabled={!!archive} key={s} onClick={() => go(1, s)}>
                    <i className={"c" + i} />
                    {s}
                    <b>{rows.filter((x) => matches(x, s)).length}</b>
                  </button>
                ))}
              </div>
            )}
            {page === 0 && (
              <section>
                <h2>Open cases by customer</h2>
                {Array.from(new Set(open.map((x) => x.customer))).map((c) => {
                  let count = open.filter((x) => x.customer === c).length;
                  return (
                    <div className="bar" key={c}>
                      {c}
                      <span>
                        <div
                          style={{ width: (100 * count) / open.length + "%" }}
                        />
                      </span>
                      {count}
                    </div>
                  );
                })}
              </section>
            )}
            {weekly && (
              <section>
                <h2>
                  {done.length} completed this week · {open.length} carried
                  forward
                </h2>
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
                    className="primary"
                    onClick={() => {
                      const r = {
                        start,
                        date: friday,
                        rows,
                        notes,
                        time: new Date().toLocaleString(),
                      };
                      save({ ...data, reports: [r, ...data.reports] });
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
                  ? "High priority · Open"
                  : weekly
                    ? "Weekly case list"
                    : "Cases"}{" "}
                ({list.length})
              </h2>
              {page === 1 && (
                <>
                  <input
                    placeholder="Search cases…"
                    value={search}
                    onChange={(ev) => q(ev.target.value)}
                  />{" "}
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
                    <tr key={x.id} onClick={() => !archive && e(x)}>
                      <td>
                        <button disabled={!!archive}>{x.id}</button>
                      </td>
                      <td>
                        {x.title}
                        <div>{x.note}</div>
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
        <dialog open>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              const old = rows.find((x) => x.id === edit.id);
              const item = {
                ...edit,
                closed: edit.status === "Completed" ? edit.closed || day() : "",
              };
              save({
                ...data,
                rows: old
                  ? rows.map((x) => (x === old ? item : x))
                  : [item, ...rows],
              });
              e(null);
            }}
          >
            <h2>{edit.id}</h2>
            {(
              [
                "title",
                "customer",
                "owner",
                "priority",
                "status",
                "note",
              ] as const
            ).map((k) => (
              <label key={k}>
                {k === "note" ? "Next action" : k}
                {["priority", "status"].includes(k) ? (
                  <select
                    value={edit[k]}
                    onChange={(ev) => e({ ...edit, [k]: ev.target.value })}
                  >
                    {(k === "status" ? states : ["High", "Medium", "Low"]).map(
                      (s) => (
                        <option key={s}>{s}</option>
                      ),
                    )}
                  </select>
                ) : (
                  <input
                    required={["title", "customer"].includes(k)}
                    pattern={
                      ["title", "customer"].includes(k) ? ".*\\S.*" : undefined
                    }
                    value={edit[k]}
                    onChange={(ev) => e({ ...edit, [k]: ev.target.value })}
                  />
                )}
              </label>
            ))}
            <button type="button" onClick={() => e(null)}>
              Cancel
            </button>{" "}
            <button className="primary">Save case</button>
          </form>
        </dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
