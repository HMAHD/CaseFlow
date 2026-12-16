import React, { useState } from "react";
import { zipSync, strToU8 } from "fflate";
import type { Ticket, Report } from "./app";

export type Action = {
  issue: string;
  decision: string;
  owner: string;
  due: string;
  done: boolean;
};
export function Actions({
  items,
  set,
  rows,
  disabled,
}: {
  items: Action[];
  set?: (a: Action[]) => void;
  rows: Ticket[];
  disabled: boolean;
}) {
  const [removed, remember] = useState<{ index: number; action: Action }[]>([]);
  return (
    <div className="agenda">
      <h3>
        Meeting actions · {items.filter((a) => !a.done).length} outstanding
      </h3>
      {items.map((a, i) =>
        set ? (
          <div className="actionRow" key={i}>
            {(["issue", "decision", "owner", "due"] as const).map((k, j) => (
              <label key={k}>
                {
                  [
                    "Case or topic",
                    "Decision / next step",
                    "Responsible person",
                    "Follow-up date",
                  ][j]
                }
                <input
                  disabled={disabled}
                  list={k === "issue" ? "topics" : undefined}
                  type={k === "due" ? "date" : "text"}
                  value={a[k]}
                  onChange={(ev) =>
                    set(
                      items.map((v, n) =>
                        i === n ? { ...a, [k]: ev.target.value } : v,
                      ),
                    )
                  }
                />
              </label>
            ))}
            <button
              disabled={disabled}
              aria-pressed={a.done}
              onClick={() =>
                set(
                  items.map((v, n) => (n === i ? { ...v, done: !a.done } : v)),
                )
              }
            >
              {a.done ? "Reopen" : "Mark done"}
            </button>
            <button
              disabled={disabled}
              type="button"
              className="removeAction"
              aria-label="Remove action"
              title={"Remove " + (a.issue || "action " + (i + 1))}
              onClick={() => {
                remember((previous) => [...previous, { index: i, action: a }]);
                set(items.filter((_, n) => i !== n));
              }}
            >
              Remove
            </button>
          </div>
        ) : (
          <p key={i}>
            {a.done ? "Done" : "Open"} · {a.issue} · {a.decision} · {a.owner} ·{" "}
            {a.due}
          </p>
        ),
      )}
      {set && (
        <>
          {removed.length > 0 && (
            <div className="undoAction" role="status">
              Action removed from this draft.
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  const last = removed[removed.length - 1];
                  const next = items.slice();
                  next.splice(last.index, 0, last.action);
                  set(next);
                  remember(removed.slice(0, -1));
                }}
              >
                Undo
              </button>
            </div>
          )}
          <datalist id="topics">
            {rows.map((r, i) => (
              <option key={i} value={r.customer + " · " + r.id}>
                {r.title}
              </option>
            ))}
          </datalist>
          <button
            disabled={disabled}
            onClick={() =>
              set([
                ...items,
                { issue: "", decision: "", owner: "", due: "", done: false },
              ])
            }
          >
            Add action
          </button>{" "}
          <span>Open actions carry forward after saving.</span>
        </>
      )}
    </div>
  );
}
type Grid = (string | number)[][];
function workbook(tabs: Record<string, Grid>) {
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
  const files: Record<string, Uint8Array> = {};
  const names = Object.keys(tabs);
  const each = (fn: (s: string, n: number) => string) =>
    names.map((s, i) => fn(s, i + 1)).join("");
  const put = (p: string, s: string) => (files[p] = strToU8(s));
  put(
    "[Content_Types].xml",
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${each((_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)}</Types>`,
  );
  put(
    "_rels/.rels",
    `<Relationships xmlns="${pkg}"><Relationship Id="r1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  );
  put(
    "xl/workbook.xml",
    `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${each((s, n) => `<sheet name="${s}" sheetId="${n}" r:id="r${n}"/>`)}</sheets></workbook>`,
  );
  put(
    "xl/_rels/workbook.xml.rels",
    `<Relationships xmlns="${pkg}">${each((_, n) => `<Relationship Id="r${n}" Type="${rel}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}</Relationships>`,
  );
  names.forEach((s, i) => {
    const rows = tabs[s];
    const cells = rows
      .map(
        (row) =>
          "<row>" +
          row
            .map((v) => {
              if (typeof v === "number") return "<c><v>" + v + "</v></c>";
              if (v.length > 32767)
                throw Error(
                  "A report cell exceeds Excel’s text limit. Use the detailed PDF.",
                );
              const text = v
                .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
                .replaceAll("&", "&amp;")
                .replaceAll("<", "&lt;")
                .replaceAll(">", "&gt;");
              return (
                '<c t="inlineStr"><is><t xml:space="preserve">' +
                text +
                "</t></is></c>"
              );
            })
            .join("") +
          "</row>",
      )
      .join("");
    put(
      "xl/worksheets/sheet" + (i + 1) + ".xml",
      `<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${rows[0].map((h, j) => `<col min="${j + 1}" max="${j + 1}" width="${/Decision|Title|Value/.test(String(h)) ? 60 : 24}" customWidth="1"/>`).join("")}</cols><sheetData>${cells}</sheetData></worksheet>`,
    );
  });
  return zipSync(files);
}
function chart(r: Report, metrics: Grid, draft: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 940;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#f2f6fb";
  c.fillRect(0, 0, 1600, 940);
  function label(
    v: any,
    x: number,
    y: number,
    size: number,
    color = "#143254",
    width = 1400,
  ) {
    c.fillStyle = color;
    c.font = "600 " + size + "px Arial";
    c.fillText(String(v), x, y, width);
  }
  label("CASEFLOW    /    WEEK ENDING " + r.date, 70, 85, 26, "#285daf");
  label(draft ? "Friday review · Draft" : "Friday review", 70, 175, 62);
  label("As of " + (r.asOf || r.date), 1180, 165, 30);
  metrics.slice(0, 8).forEach(([key, v], i) => {
    const x = 70 + (i % 4) * 370,
      y = 230 + Math.floor(i / 4) * 190;
    c.fillStyle = "#ffffff";
    c.fillRect(x, y, 346, 166);
    label(key, x + 22, y + 46, 24, "#456285", 302);
    label(v, x + 22, y + 130, 62);
  });
  metrics.slice(8).forEach(([key, v], i) => {
    const y = 680 + i * 55;
    label(key, 70, y, 25);
    label(v, 1450, y, 25);
    c.fillStyle = "#dce6f5";
    c.fillRect(330, y - 18, 1070, 17);
    c.fillStyle = "#286acc";
    c.fillRect(
      330,
      y - 18,
      (1070 * Number(v)) / Math.max(1, Number(metrics[0][1])),
      17,
    );
  });
  return canvas.toDataURL("image/png");
}
export function Exports({
  report: r,
  draft = false,
  open,
  done,
}: {
  report: Report;
  draft?: boolean;
  open: Ticket[];
  done: Ticket[];
}) {
  const [status, msg] = useState(""),
    [preview, show] = useState("");
  const actions = r.actions || [],
    cutoff = r.asOf || r.date;
  const metrics: Grid = [
    ["Open", open.length],
    ["Completed this week", done.length],
    ["High priority", open.filter((x) => x.priority === "High").length],
    ["Overdue", open.filter((x) => x.due && x.due < cutoff).length],
    [
      "Opened this week",
      r.rows.filter(
        (x) => x.opened && x.opened >= r.start && x.opened <= cutoff,
      ).length,
    ],
    ["Recorded reopenings", r.reopened ?? "Unknown"],
    ["Open actions", actions.filter((a) => !a.done).length],
    [
      "Undated completions",
      r.rows.filter((x) => x.status === "Completed" && !x.closed).length,
    ],
    ...["Pending", "In progress", "Waiting", "On hold"].map((s) => [
      s,
      open.filter((x) => x.status === s).length,
    ]),
  ];
  async function download(kind: string) {
    try {
      const bytes =
        kind === "png"
          ? Uint8Array.from(atob(chart(r, metrics, draft).split(",")[1]), (c) =>
              c.charCodeAt(0),
            )
          : workbook({
              Summary: [
                ["Metric", "Value"],
                ["Week ending", r.date],
                ["As of", cutoff],
                ...(draft ? [["Report status", "Draft"]] : []),
                ...metrics,
                ["Previous open", r.previous ?? "Unavailable"],
                ["Notes", r.notes],
              ],
              Actions: [
                ["Case or topic", "Decision", "Owner", "Due", "Status"],
                ...actions.map((a) => [
                  a.issue,
                  a.decision,
                  a.owner,
                  a.due,
                  a.done ? "Done" : "Open",
                ]),
              ],
              Cases: [
                [
                  "ID",
                  "Customer",
                  "Title",
                  "Owner",
                  "Priority",
                  "Status",
                  "Due",
                  "Closed",
                ],
                ...[...open, ...done].map((t) => [
                  t.id,
                  t.customer,
                  t.title,
                  t.owner,
                  t.priority,
                  t.status,
                  t.due || "",
                  t.closed || "",
                ]),
              ],
            });
      const native = (window as any).__TAURI__?.core.invoke;
      if (native) {
        const ok = await native(
          "save_report",
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
        );
        msg(ok ? "Report saved." : "Save cancelled.");
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes]));
      a.download = "CaseFlow-" + r.date + (draft ? "-draft" : "") + "." + kind;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      msg("Download requested.");
    } catch (e) {
      msg(String(e));
    }
  }
  return (
    <div className="reportTools">
      <button onClick={() => download("xlsx")}>Export Excel</button>
      <button onClick={() => download("png")}>Dashboard PNG</button>
      <button onClick={() => show(chart(r, metrics, draft))}>
        Present dashboard
      </button>
      <span role="status">{status}</span>
      {preview && (
        <dialog
          className="presentation"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => show("")}
        >
          <button onClick={() => show("")}>Close presentation</button>
          <img src={preview} alt="Friday review dashboard" />
        </dialog>
      )}
    </div>
  );
}
