export interface SessionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type SessionMap = Record<string, string>;

export const SESSION_STORAGE_KEY = "pb_sess";

export function loadSessions(storage: SessionStorage, key = SESSION_STORAGE_KEY): SessionMap {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const sessions: SessionMap = {};
    for (const [name, sessionId] of Object.entries(value)) {
      if (typeof sessionId === "string") sessions[name] = sessionId;
    }
    return sessions;
  } catch {
    return {};
  }
}

export function saveSessions(
  storage: SessionStorage,
  sessions: SessionMap,
  key = SESSION_STORAGE_KEY,
): void {
  try {
    storage.setItem(key, JSON.stringify(sessions));
  } catch {
    // Storage is best-effort; a blocked or full store must not interrupt chat.
  }
}

export function getStoredValue(storage: SessionStorage, key: string): string {
  try {
    return storage.getItem(key) || "";
  } catch {
    return "";
  }
}

export function setStoredValue(storage: SessionStorage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Preserve the legacy silent-failure behavior.
  }
}

export const paperSessionStore = Object.freeze({
  SESSION_STORAGE_KEY,
  loadSessions,
  saveSessions,
  getStoredValue,
  setStoredValue,
});
