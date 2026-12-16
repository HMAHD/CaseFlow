import type { Ticket } from "./app";
import type { Entry } from "./modules";
import { caseKey } from "./modules";

export type Batch = {
  sheet: string;
  path: string;
  template: number;
  styleRow: number;
  columns: Record<string, string>;
  tickets: Ticket[];
  missing: string[];
  blocked?: string;
};
export function batches(all: Entry[], rows: Ticket[]) {
  const result: Batch[] = [];
  for (const sheet of new Set(all.map((e) => e.sheet))) {
    const entries = all.filter(
      (e) => e.sheet === sheet && e.row.id && e.row.title,
    );
    if (!entries.length) continue;
    const last = entries[entries.length - 1];
    const tickets = rows.filter(
      (t) =>
        t.createdHere === "yes" &&
        t.customer.trim().toLowerCase() === sheet.trim().toLowerCase() &&
        !all.some(
          (e) =>
            caseKey(e.row) === caseKey(t) ||
            (e.sheet === sheet &&
              e.row.id.toLowerCase() === t.id.toLowerCase()),
        ),
    );
    if (!tickets.length) continue;
    const columns = { ...last.columns };
    const saved = rows
      .filter((t) => t.excelLink)
      .map((t) => JSON.parse(t.excelLink!))
      .find((link) => link.sheet === sheet);
    if (saved)
      for (const [k, col] of Object.entries(saved.columns) as [
        string,
        string,
      ][]) {
        if (col in last.source) columns[k] = col;
      }
    let destination = last.line;
    // Leave reserved IDs in place. Never treat arbitrary footer labels as slots.
    for (const e of all) {
      if (
        e.sheet === sheet &&
        e.line === destination + 1 &&
        !e.row.title &&
        !e.raw &&
        /^[A-Za-z0-9_-]+#\d+$/.test(e.row.id)
      )
        destination = e.line;
    }
    const batch: Batch = {
      sheet,
      path: last.path,
      template: destination,
      styleRow: last.line,
      columns,
      tickets,
      missing: [],
    };
    if (
      !columns.id ||
      !columns.title ||
      !columns.status ||
      !columns.priority ||
      new Set(Object.values(columns)).size !== Object.keys(columns).length
    )
      batch.blocked = "Missing or overlapping columns";
    if (
      entries.some(
        (e) =>
          e.row.customer.trim().toLowerCase() !== sheet.trim().toLowerCase(),
      )
    )
      batch.blocked = "Multiple or mismatched customers";
    if (columns.id !== last.columns.id || columns.title !== last.columns.title)
      batch.blocked = "Custom identity mapping";
    for (const k of [
      "owner",
      "hours",
      "note",
      "opened",
      "advised",
      "assigned",
      "due",
      "closed",
      "comments",
      "kind",
      "unit",
      "action",
      "opportunity",
      "openedBy",
    ])
      if (!columns[k] && tickets.some((t) => t[k])) batch.missing.push(k);
    result.push(batch);
  }
  return result;
}
function letters(n: number) {
  let s = "";
  while (n) {
    n--;
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
}
const cells = /<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g;
function rowAt(xml: string, n: number) {
  return new RegExp(
    '<row\\b(?=[^>]*\\br="' + n + '")[^>]*?(?:/>|>[\\s\\S]*?</row>)',
  ).exec(xml);
}
function text(value: string) {
  if (value.length > 32767 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value))
    throw Error("Invalid Excel text");
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r/g, "&#13;");
}
function formula(raw: string, line: number, target: number) {
  const expression = /<f>([^<]+)<\/f>/.exec(raw)?.[1];
  if (!expression || /["!\[\]']/.test(expression))
    throw Error("Complex formula in template");
  return expression.replace(
    /(^|[^A-Z0-9_.])(\$?[A-Z]{1,3})(\$?)(\d+)\b(?!\()/g,
    (_, prefix, col, absolute, row) => {
      if (!absolute && +row !== line)
        throw Error("Non-local formula in template");
      return prefix + col + absolute + (absolute ? row : target);
    },
  );
}
export function append(xml: string, b: Batch) {
  const start = b.template,
    end = start + b.tickets.length;
  if (end > 1048576 || /<(?:sheetProtection|tableParts)\b/.test(xml))
    throw Error("Protected or structured sheet");
  const template = rowAt(xml, start),
    layout = rowAt(xml, b.styleRow);
  if (!template || !layout) throw Error("No template row");
  const styles = new Map<string, string>(),
    formulas = new Map<string, string>();
  for (const [raw] of layout[0].matchAll(cells)) {
    const col = /\br="([A-Z]+)\d+"/.exec(raw)?.[1];
    if (!col) throw Error("Missing cell reference");
    styles.set(col, raw.match(/\bs="\d+"/)?.[0] || "");
    if (/<f\b/.test(raw)) formulas.set(col, raw);
  }
  const fields = new Map(
    Object.entries(b.columns).map(([k, v]) => [letters(parseInt(v, 10)), k]),
  );
  const cols = Array.from(new Set([...styles.keys(), ...fields.keys()])).sort(
    (a, b) => a.length - b.length || a.localeCompare(b),
  );
  const merges: string[] = [];
  for (const m of xml.matchAll(
    /<mergeCell\b[^>]*ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g,
  )) {
    if (
      +m[4] < b.styleRow ||
      +m[2] > end ||
      (+m[2] > b.styleRow && +m[4] <= start)
    )
      continue;
    if (
      +m[2] === +m[4] &&
      +m[2] > start &&
      xml.includes('ref="' + m[1] + b.styleRow + ":" + m[3] + b.styleRow + '"')
    )
      continue;
    if (+m[2] !== b.styleRow || +m[4] !== b.styleRow)
      throw Error("Merged area overlaps destination");
    for (let n = start + 1; n <= end; n++)
      if (!xml.includes('ref="' + m[1] + n + ":" + m[3] + n + '"'))
        merges.push('<mergeCell ref="' + m[1] + n + ":" + m[3] + n + '"/>');
  }
  const rows: string[] = [];
  let offset = template.index + template[0].length;
  for (const [i, t] of b.tickets.entries()) {
    const n = start + i + 1,
      existing = rowAt(xml, n);
    if (existing) {
      if (
        existing.index < offset ||
        xml.slice(offset, existing.index).trim() ||
        /<(?:v|f|is|extLst)\b/.test(existing[0])
      )
        throw Error("Destination row " + n + " is occupied");
      offset = existing.index + existing[0].length;
    }
    const content = cols
      .map((col) => {
        const key = fields.get(col),
          value = String(key ? (t[key] ?? "") : "");
        const open = '<c r="' + col + n + '" ' + (styles.get(col) || "");
        if (formulas.has(col)) {
          if (value) throw Error("Template formula overlaps " + key);
          return (
            open +
            "><f>" +
            formula(formulas.get(col)!, b.styleRow, n) +
            "</f></c>"
          );
        }
        if (!value) return open + "/>";
        if (key === "hours" && /^\d+(\.\d+)?$/.test(value))
          return open + ' t="n"><v>' + value + "</v></c>";
        return (
          open +
          ' t="inlineStr"><is><t xml:space="preserve">' +
          text(value) +
          "</t></is></c>"
        );
      })
      .join("");
    rows.push('<row r="' + n + '">' + content + "</row>");
  }
  xml =
    xml.slice(0, template.index + template[0].length) +
    rows.join("") +
    xml.slice(offset);
  xml = xml.replace(
    /(<autoFilter\b[^>]*\bref="[A-Z]+\d+:[A-Z]+)(\d+)"/,
    (_, prefix, n) => prefix + Math.max(end, +n) + '"',
  );
  xml = xml.replace(
    /<dimension ref="([A-Z]+\d+:[A-Z]+)(\d+)"/,
    (_, p, n) => '<dimension ref="' + p + Math.max(end, +n) + '"',
  );
  if (merges.length)
    xml = xml.replace(
      /<mergeCells\b([^>]*)>([\s\S]*?)<\/mergeCells>/,
      (_, attrs, body) =>
        "<mergeCells" +
        attrs.replace(
          /count="(\d+)"/,
          (_, n) => 'count="' + (+n + merges.length) + '"',
        ) +
        ">" +
        body +
        merges.join("") +
        "</mergeCells>",
    );
  // Extend only simple totals above the case list ending on the template row.
  return xml.replace(
    /<f>((?:SUM|COUNT|COUNTA)\(\$?([A-Z]+)\$?(\d+):\$?\2\$?)(\d+)\)<\/f>/g,
    (raw, head, col, first, last, pos) =>
      (+last === start || +last === b.styleRow) &&
      +first <= start &&
      pos < template.index
        ? "<f>" + head + end + ")</f>"
        : raw,
  );
}
