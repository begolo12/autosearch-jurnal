const DB_NAME = "smartsari_pdf_cache_v1";
const STORE_NAME = "pdfs";
const MAX_ENTRIES = 25;
const TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface ClientCachedPdfEntry {
  paperKey: string;
  pdfUrl?: string | null;
  blob?: Blob | null;
  extractedText?: string | null;
  sourceKind?: string;
  savedAt: number;
  expiresAt: number;
}

function canUseIndexedDb(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase | null> {
  if (!canUseIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "paperKey" });
          store.createIndex("savedAt", "savedAt", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getClientCachedPdf(
  paperKey: string
): Promise<ClientCachedPdfEntry | null> {
  if (!paperKey) return null;
  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(paperKey);
      req.onsuccess = () => {
        const entry = req.result as ClientCachedPdfEntry | undefined;
        if (!entry || entry.expiresAt <= Date.now()) {
          resolve(null);
          return;
        }
        resolve(entry);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onabort = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveClientCachedPdf(
  paperKey: string,
  patch: {
    pdfUrl?: string | null;
    blob?: Blob | null;
    extractedText?: string | null;
    sourceKind?: string;
  }
): Promise<void> {
  if (!paperKey) return;
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(paperKey);

      getReq.onsuccess = () => {
        const existing = getReq.result as ClientCachedPdfEntry | undefined;
        const now = Date.now();
        const next: ClientCachedPdfEntry = {
          paperKey,
          pdfUrl: patch.pdfUrl !== undefined ? patch.pdfUrl : existing?.pdfUrl ?? null,
          blob: patch.blob !== undefined ? patch.blob : existing?.blob ?? null,
          extractedText:
            patch.extractedText !== undefined
              ? patch.extractedText
              : existing?.extractedText ?? null,
          sourceKind: patch.sourceKind ?? existing?.sourceKind ?? "cache",
          savedAt: now,
          expiresAt: now + TTL_MS,
        };
        store.put(next);

        // Trim oldest entries if store exceeds MAX_ENTRIES
        const allReq = store.getAll();
        allReq.onsuccess = () => {
          const items = (allReq.result as ClientCachedPdfEntry[]) || [];
          const valid = items
            .filter((item) => item.expiresAt > now)
            .sort((a, b) => b.savedAt - a.savedAt);

          for (const expired of items) {
            if (expired.expiresAt <= now) {
              store.delete(expired.paperKey);
            }
          }
          if (valid.length > MAX_ENTRIES) {
            for (const extra of valid.slice(MAX_ENTRIES)) {
              store.delete(extra.paperKey);
            }
          }
        };
      };

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearClientPdfCache(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
