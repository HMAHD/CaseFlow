// Keep unfinished imports separate from the workspace and its portable backups.
let connection: Promise<IDBDatabase> | undefined;
function store() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("caseflow-local", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("records");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  }));
}
export async function record(key: string, value?: unknown) {
  const db = await store();
  return new Promise<any>((resolve, reject) => {
    const tx = db.transaction(
      "records",
      value === undefined ? "readonly" : "readwrite",
    );
    const table = tx.objectStore("records");
    const request =
      value === undefined
        ? table.get(key)
        : value === null
          ? table.delete(key)
          : table.put(value, key);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
