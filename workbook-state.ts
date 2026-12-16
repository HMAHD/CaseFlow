import type { Ticket } from "./app";

type Link = { target: string; hash: string };
type Marker = Link & { source: string; backup?: string };
const validHash = (v: unknown) =>
  typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
function parse(raw: string | null): Link | null {
  try {
    const parsed = JSON.parse(raw ?? "null");
    if (
      typeof parsed?.target === "string" &&
      /[^\\/]\.xlsx$/i.test(parsed.target) &&
      validHash(parsed.hash)
    )
      return parsed;
  } catch {}
  return null;
}

export const readIntent = () => localStorage.getItem("writeIntent");
export const hasIntent = () => readIntent() !== null;
export function markerOf(raw: string | null) {
  const file = parse(raw) as Marker | null;
  return file &&
    validHash(file.source) &&
    (file.backup === undefined || typeof file.backup === "string")
    ? file
    : null;
}
export function journalWrite(value: string) {
  if (value) localStorage.setItem("writeIntent", value);
  else localStorage.removeItem("writeIntent");
}
export const linkInfo = () => parse(localStorage.getItem("autoWorkbook"));
export function sameLink(expected: Link) {
  const file = linkInfo();
  return file?.target === expected.target && file.hash === expected.hash;
}
export function disconnectLink(paused = false) {
  localStorage.removeItem("autoWorkbook");
  if (paused) localStorage.setItem("linkIssue", "1");
  else localStorage.removeItem("linkIssue");
}
export function pauseLink(expected: Link) {
  if (!sameLink(expected)) return false;
  disconnectLink(true);
  return true;
}
export function approveLink(file: Link) {
  const value = JSON.stringify(file);
  if (!parse(value)) throw Error("Invalid workbook link.");
  localStorage.setItem("autoWorkbook", value);
  localStorage.removeItem("linkIssue");
}
export function linkProblem() {
  return (
    !!localStorage.getItem("linkIssue") ||
    (localStorage.getItem("autoWorkbook") !== null && !linkInfo())
  );
}
export function connectionStatus(pending: number) {
  if (hasIntent()) return "Verification needed";
  if (linkProblem()) return "Check workbook";
  if (pending)
    return pending + " pending · " + (linkInfo() ? "linked" : "unlinked");
  return linkInfo() ? "Workbook linked" : "Disconnected";
}
export const localWrite = "Local write · cloud unverified";
export function needsReview(state?: string) {
  return !!state && state !== localWrite && state !== "Matches baseline";
}
export function caseStatus(ticket: Ticket, state?: string) {
  if (state === localWrite) return "Excel updated locally · cloud unverified";
  if (state === "Saved copy" || state === "Download requested")
    return state + " · original pending";
  if (state === "Failed") return "Excel update failed · review";
  if (needsReview(state)) return "Excel update pending";
  if (ticket.excelLink) return "Linked to Excel";
  return "CaseFlow only";
}
export function queueAfterEdit(ticket: Ticket, fields: string[]) {
  if (!ticket.excelLink) return "Pending";
  try {
    const { initial } = JSON.parse(ticket.excelLink);
    if (
      initial &&
      fields.every(
        (key) => String(ticket[key] ?? "") === String(initial[key] ?? ""),
      )
    )
      return "Matches baseline";
  } catch {}
  return "Pending";
}
