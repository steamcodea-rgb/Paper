import type { ChatMessageRecord } from "./chat-view";

export interface ChatStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ProjectSnapshot {
  html: string;
  pid?: string;
  chatLog: ChatMessageRecord[];
  vers: string[];
}

export interface ProjectSnapshotInput {
  html: string;
  pid: string;
  chatLog: ChatMessageRecord[];
  versions: string[];
}

function isMessage(value: unknown): value is ChatMessageRecord {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (item.r === "a" || item.r === "u") && typeof item.t === "string";
}

function normalizeMessages(value: unknown): ChatMessageRecord[] {
  return Array.isArray(value) ? value.filter(isMessage) : [];
}

export function loadChatHistory(storage: ChatStorage, key: string, limit: number): ChatMessageRecord[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) || "[]");
    return normalizeMessages(parsed).slice(-Math.max(1, limit));
  } catch {
    return [];
  }
}

export function saveChatHistory(
  storage: ChatStorage,
  key: string,
  messages: ChatMessageRecord[],
  limit: number,
): void {
  try {
    storage.setItem(key, JSON.stringify(messages.slice(-Math.max(1, limit))));
  } catch {
    // Keep the previous behavior: storage failures do not interrupt the conversation.
  }
}

export function loadProjectSnapshot(storage: ChatStorage, key: string): ProjectSnapshot | null {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) || "null");
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    if (typeof value.html !== "string" || !value.html) return null;
    const versions = Array.isArray(value.vers)
      ? value.vers.filter((item): item is string => typeof item === "string")
      : [];
    return {
      html: value.html,
      ...(typeof value.pid === "string" ? { pid: value.pid } : {}),
      chatLog: normalizeMessages(value.chatLog),
      vers: versions.length ? versions : [value.html],
    };
  } catch {
    return null;
  }
}

export function saveProjectSnapshot(storage: ChatStorage, key: string, input: ProjectSnapshotInput): void {
  try {
    storage.setItem(key, JSON.stringify({
      html: input.html,
      pid: input.pid,
      chatLog: input.chatLog.slice(-30),
      vers: input.versions.slice(-5),
    }));
  } catch {
    // Preserve the legacy silent-failure behavior.
  }
}

export function clearProjectSnapshot(storage: ChatStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Preserve the legacy silent-failure behavior.
  }
}

export const paperChatHistory = Object.freeze({
  loadChatHistory,
  saveChatHistory,
  loadProjectSnapshot,
  saveProjectSnapshot,
  clearProjectSnapshot,
});
