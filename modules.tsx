import React, { useState } from "react";
import read, { readSheetNames } from "read-excel-file";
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
function parse(grid: unknown[][], sheet: string, existing: Ticket[]) {
  const i = grid.findIndex((r) => r.some((v) => /^case id$/i.test(cell(v))));
  if (i < 0) throw Error("Select a case sheet with a Case ID column.");
  const keys = grid[i].map((x) => cell(x).toLowerCase().replace(/\s+/g, " "));
  const seen = new Set(existing.map((x) => x.id.toLowerCase()));
  const valid: Ticket[] = [],
    errors: string[] = [];
  grid.slice(i + 1).forEach((r, j) => {
    const get = (pattern: RegExp) =>
      cell(r[keys.findIndex((h) => pattern.test(h))]);
    const id = get(/^case id$/),
      title = get(/request description|short description/),
      raw = get(/^status$/);
    if (!title && !id && !raw) return;
    const status = /^(completed|closed)$/i.test(raw)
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
    const issue =
      !id || !title
        ? "Missing ID or description"
        : seen.has(id.toLowerCase())
          ? "Duplicate ID"
          : !status
            ? "Review status " + raw
            : !["High", "Medium", "Low"].includes(priority)
              ? "Check priority"
              : !Number.isFinite(Number(hours)) || Number(hours) < 0
                ? "Check effort"
                : "";
    if (issue) {
      errors.push("Row " + (i + j + 2) + " · " + issue);
      return;
    }
    seen.add(id.toLowerCase());
    valid.push({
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
      history: ["Imported · " + new Date().toLocaleString() + " · " + raw],
    });
  });
  return { valid, errors };
}
export function Importer({ data, save, busy }: Props) {
  const [file, fileSet] = useState<File>(),
    [names, set] = useState<string[]>([]),
    [sheet, pick] = useState(""),
    [preview, view] = useState<ReturnType<typeof parse>>(),
    [message, msg] = useState(""),
    [loading, wait] = useState(false);
  async function run(fn: () => Promise<void>) {
    view(undefined);
    msg("");
    wait(true);
    try {
      await fn();
    } catch (e) {
      msg(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h2>Import cases from Excel</h2>
      <p>
        Use a test copy. Select one customer sheet at a time. This preview
        appends cases to the sample workspace and leaves Excel unchanged.
      </p>
      <input
        type="file"
        accept=".xlsx"
        disabled={loading || busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          run(async () => {
            fileSet(f);
            set([]);
            if (f) {
              const list = await readSheetNames(f);
              set(list);
              pick(list[0]);
            }
          });
        }}
      />
      {names.length > 0 && (
        <>
          <select
            aria-label="Worksheet"
            disabled={loading || busy}
            value={sheet}
            onChange={(e) => {
              pick(e.target.value);
              view(undefined);
              msg("");
            }}
          >
            {names.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            disabled={loading || busy}
            onClick={() =>
              run(async () =>
                view(parse(await read(file!, { sheet }), sheet, data.rows)),
              )
            }
          >
            Preview sheet
          </button>
        </>
      )}
      <p role="status">{loading ? "Reading workbook…" : message}</p>
      {preview && (
        <>
          <h2>
            {preview.valid.length} ready · {preview.errors.length} skipped
          </h2>
          <details>
            <summary>Validation issues</summary>
            {preview.errors.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </details>
          <table>
            <tbody>
              {preview.valid.map((x) => (
                <tr key={x.id}>
                  <td>{x.id}</td>
                  <td>{x.customer}</td>
                  <td>{x.title}</td>
                  <td>{x.status}</td>
                  <td>{x.hours} h</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            className="primary"
            disabled={!preview.valid.length || busy}
            onClick={async () => {
              if (
                await save({ ...data, rows: [...preview.valid, ...data.rows] })
              ) {
                msg("Imported " + preview.valid.length + " cases");
                view(undefined);
              }
            }}
          >
            Import valid cases
          </button>
        </>
      )}
    </section>
  );
}
