import React from "react";
import type { Ticket } from "./app";

export function Executive({
  open,
  done,
  date,
  asOf,
  notes,
  unknown,
  draft = false,
}: {
  open: Ticket[];
  done: number;
  date: string;
  asOf: string;
  notes: string;
  unknown: number;
  draft?: boolean;
}) {
  const counts = new Map<string, number>();
  for (const t of open)
    counts.set(t.customer, (counts.get(t.customer) || 0) + 1);
  const customers = Array.from(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6);
  return (
    <article className="executive">
      <small>CASEFLOW · WEEK ENDING {date}</small>
      <h1>Support & change requests</h1>
      <p>
        Friday review · {draft ? "Draft" : "Snapshot"} as of {asOf}
      </p>
      <div className="kpis">
        {Object.entries({
          "Open cases": open.length,
          "Completed this week": done,
          "High priority": open.filter((t) => t.priority === "High").length,
          Overdue: open.filter((t) => t.due && t.due < asOf).length,
        }).map(([label, value]) => (
          <div key={label}>
            {label}
            <b>{value}</b>
          </div>
        ))}
      </div>
      <h2>Open workload</h2>
      {["Pending", "In progress", "Waiting", "On hold"].map((s) => (
        <p key={s}>
          {s}
          <strong>{open.filter((t) => t.status === s).length}</strong>
        </p>
      ))}
      <p>
        Awaiting assignment
        <strong>{open.filter((t) => !t.owner.trim()).length}</strong>
      </p>
      <h2>Largest open queues · {counts.size} customers overall</h2>
      {customers.map(([name, count]) => (
        <p key={name}>
          {name}
          <strong>{count}</strong>
        </p>
      ))}
      <h2>Meeting notes · excerpt</h2>
      <div className="excerpt">{notes.trim() || "No notes recorded."}</div>
      <p>
        {unknown} completed without a finish date excluded from the weekly
        figure.
      </p>
      <p>
        {draft
          ? "Draft report. Use View report for full notes and case details."
          : "Full notes and case details are in the archived review."}
      </p>
    </article>
  );
}
