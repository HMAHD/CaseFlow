import assert from "node:assert/strict";
import { buildSync } from "esbuild";
const { outputFiles } = buildSync({
  entryPoints: ["workbook-state.ts"],
  write: false,
  format: "esm",
});
const state = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
  removeItem: (key) => store.delete(key),
};
const a = { target: "C:/Demo/A.xlsx", hash: "a".repeat(64) };
const b = { target: "C:/Demo/B.xlsx", hash: "b".repeat(64) };
state.approveLink(a);
state.approveLink(b);
assert.equal(state.pauseLink(a), false);
assert.deepEqual(state.linkInfo(), b);
assert.equal(state.markerOf(JSON.stringify({ ...a, source: "" })), null);
assert.equal(
  state.markerOf(JSON.stringify({ ...a, source: b.hash })).target,
  a.target,
);
localStorage.setItem("writeIntent", "");
assert.equal(state.connectionStatus(0), "Verification needed");
state.journalWrite("");
assert.equal(state.needsReview("Saved copy"), true);
assert.equal(state.needsReview("Download requested"), true);
assert.equal(state.needsReview(state.localWrite), false);
const row = {
  title: "New",
  excelLink: JSON.stringify({ initial: { title: "Old" } }),
};
assert.equal(state.needsReview(state.queueAfterEdit(row, ["title"])), true);
row.title = "Old";
assert.equal(state.needsReview(state.queueAfterEdit(row, ["title"])), false);
console.log("Workbook recovery, stale link and queue checks passed");
