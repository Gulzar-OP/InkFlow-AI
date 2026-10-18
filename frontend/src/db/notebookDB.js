
import { openDB } from "idb";

const DB_NAME = "inkflow-ai";
const DB_VERSION = 1;
const STORE_NAME = "workspace";

const WORKSPACE_KEY = "main";

let databasePromise = null;

export function getDatabase() {
  if (!databasePromise) {
    databasePromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }

  return databasePromise;
}

export async function loadWorkspace() {
  const db = await getDatabase();

  return (
    (await db.get(STORE_NAME, WORKSPACE_KEY)) ||
    null
  );
}

export async function saveWorkspace(workspace) {
  const db = await getDatabase();

  const transaction = db.transaction(
    STORE_NAME,
    "readwrite"
  );

  await transaction.store.put(
    structuredClone(workspace),
    WORKSPACE_KEY
  );

  await transaction.done;

  return true;
}

export function getLegacyDrawing() {
  const key = "inkflow-editor-v3";

  try {
    const saved = JSON.parse(
      localStorage.getItem(key) || "null"
    );

    if (Array.isArray(saved?.objects)) {
      return saved.objects;
    }
  } catch (error) {
    console.warn("Legacy drawing unavailable:", error);
  }

  return [];
}
