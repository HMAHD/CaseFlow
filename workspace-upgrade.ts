import type { Data, Ticket } from "./app";

// Only the original eight-field records qualify. The old generator supplied
// the installation date for closed rows, so fingerprint its presence only.
const signatures = new Set([
  "83c4ad28aaea84ba51412fd815287444b649628b97bba9b4ef74705f1c27571f",
  "60f13c5e0af5a4d4fcd8356d2949819408fc2af7f13bf7b6b07465f8cd1d4a31",
  "3a1d42336ef44bce8cc11088d862a0adfe05bd1d29e45fefe4eb866bc7569f05",
  "9af64d49250be1a6d6bcc7de618dc351e4b3fad23c23f674b84019c87efa0449",
  "2762ce123deac51ff79c5a15f623b5049d90ec4c9087aa03113423ca3188a254",
  "8b893bd7e9d8d776dd6ca80b4e3bba35ec000d16f74da50d6fc920f44dd0f171",
  "cfd9bd73e3f7ef58948f1e3d6b1954044d4323566a2531c9ad4cb5f837c4515f",
  "24a8685dc985f6d5c6bdf0dba15f2e1525a4115f2a5e09669d0147ea6448ef2b",
  "21cf144bd251da15abd6f595ec5b484e96817f61a2c41ac664ffe08bdafb0265",
  "a4eb2ad23fa8bb6881550431b1701d45750d5d408a97c8f2494a04d5ce1364ee",
  "8b4044dfb72776d63536aa26c5a9aeaeb017abfe30588695be37aec6124d4bfe",
  "26876f8f315ad5f8150e7c3b055461b4b1a4db18b5644058f3891eda12c741d3",
]);
const fields = [
  "id",
  "title",
  "customer",
  "owner",
  "status",
  "priority",
  "note",
  "closed",
] as const;
async function unchanged(row: Ticket) {
  if (
    !row ||
    !/^CF-1(?:0[1-9]|1[0-2])$/.test(row.id) ||
    Object.keys(row).length !== fields.length ||
    fields.some((key) => typeof row[key] !== "string")
  )
    return false;
  if (row.closed && !/^\d{4}-\d{2}-\d{2}$/.test(row.closed)) return false;
  const values = fields.map((key) =>
    key === "closed" ? !!row.closed : row[key],
  );
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(values)),
  );
  return signatures.has(
    Array.from(new Uint8Array(hash), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join(""),
  );
}

export async function upgradeWorkspace(
  data: Data,
  keyOf: (t: Ticket) => string,
): Promise<Data> {
  const removed = new Set<Ticket>();
  const protectedKeys = new Set<string>();
  for (const row of data.rows) {
    if (await unchanged(row)) removed.add(row);
    else if (row.excelLink || row.createdHere || row.history)
      protectedKeys.add(keyOf(row));
  }
  // Historical snapshots omit provenance. Protect identities still linked to real cases.
  const affected = new Set<string>();
  for (const report of data.reports) {
    for (const row of report.rows) {
      if ((await unchanged(row)) && !protectedKeys.has(keyOf(row))) {
        removed.add(row);
        affected.add(report.date);
      }
    }
  }
  if (!removed.size) return data;
  const rows = data.rows.filter((t) => !removed.has(t));
  const queue = data.queue ? { ...data.queue } : undefined;
  if (queue)
    for (const row of removed)
      if (!rows.some((t) => keyOf(t) === keyOf(row))) delete queue[keyOf(row)];
  const reports = data.reports.map((report) => {
    const prior = new Date(report.date + "T12:00:00Z");
    prior.setUTCDate(prior.getUTCDate() - 7);
    const comparisonChanged =
      Number.isFinite(+prior) && affected.has(prior.toISOString().slice(0, 10));
    return {
      ...report,
      rows: report.rows.filter((t) => !removed.has(t)),
      previous: comparisonChanged ? undefined : report.previous,
    };
  });
  return { ...data, rows, queue, reports };
}
