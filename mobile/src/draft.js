// The unsent inspection is kept on the phone (IndexedDB) and deleted after a successful upload.
const open = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open("checklist", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("draft");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

async function run(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft", mode);
    const req = action(tx.objectStore("draft"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const loadDraft = (user) => run("readonly", (s) => s.get(user));
export const saveDraft = (user, draft) => run("readwrite", (s) => s.put(draft, user));
export const clearDraft = (user) => run("readwrite", (s) => s.delete(user));
