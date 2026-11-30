export interface VersionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface VersionSettings {
  maxCount: number;
  maxMB: number;
  autoTrim: boolean;
}

export interface VersionSnapshot {
  id: string;
  html: string;
  title: string;
  label: string;
  at: number;
  chatLog: unknown[];
}

export const VERSION_DEFAULTS: VersionSettings = Object.freeze({
  maxCount: 20,
  maxMB: 4,
  autoTrim: true,
});

export function versionStorageKey(pid: string): string {
  return "pb_versions_" + pid;
}

export function versionSettingsKey(pid: string): string {
  return "pb_version_settings_" + pid;
}

export function getVersionSettings(storage: VersionStorage, pid: string): VersionSettings {
  try {
    return { ...VERSION_DEFAULTS, ...JSON.parse(storage.getItem(versionSettingsKey(pid)) || "{}") };
  } catch {
    return { ...VERSION_DEFAULTS };
  }
}

export function readVersionSnapshots(storage: VersionStorage, pid: string): VersionSnapshot[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(versionStorageKey(pid)) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function snapshotBytes(list: unknown[]): number {
  return JSON.stringify(list).length * 2;
}

export function trimVersionSnapshots(
  snapshots: VersionSnapshot[],
  maxCount: number,
  maxMB: number,
): VersionSnapshot[] {
  const result = [...snapshots];
  const limit = maxMB * 1024 * 1024;
  while ((result.length > maxCount || snapshotBytes(result) > limit) && result.length > 1) {
    result.shift();
  }
  return result;
}

export function saveVersionSnapshot(
  storage: VersionStorage,
  pid: string,
  html: string,
  chatLog: unknown[],
  label: string,
  timestamp = Date.now(),
): boolean {
  if (!html) return false;

  const snapshots = readVersionSnapshots(storage, pid);
  const last = snapshots[snapshots.length - 1];
  const title = (html.match(/<title[^>]*>([^<]{1,60})/i) || [])[1] || "صفحة بلا عنوان";
  const snapshot: VersionSnapshot = {
    id: timestamp.toString(36),
    html,
    title,
    label: label || "تحديث الصفحة",
    at: timestamp,
    chatLog: chatLog.slice(-30),
  };

  if (last && last.html === html) snapshots[snapshots.length - 1] = snapshot;
  else snapshots.push(snapshot);

  const settings = getVersionSettings(storage, pid);
  const bounded = settings.autoTrim
    ? trimVersionSnapshots(snapshots, settings.maxCount, settings.maxMB)
    : snapshots;

  try {
    storage.setItem(versionStorageKey(pid), JSON.stringify(bounded));
    return true;
  } catch {
    return false;
  }
}

export function saveVersionSettings(
  storage: VersionStorage,
  pid: string,
  settings: VersionSettings,
): boolean {
  try {
    storage.setItem(versionSettingsKey(pid), JSON.stringify(settings));
    if (settings.autoTrim) {
      const snapshots = trimVersionSnapshots(
        readVersionSnapshots(storage, pid),
        settings.maxCount,
        settings.maxMB,
      );
      storage.setItem(versionStorageKey(pid), JSON.stringify(snapshots));
    }
    return true;
  } catch {
    return false;
  }
}

export const paperProjectVersions = Object.freeze({
  VERSION_DEFAULTS,
  versionStorageKey,
  versionSettingsKey,
  getVersionSettings,
  readVersionSnapshots,
  snapshotBytes,
  trimVersionSnapshots,
  saveVersionSnapshot,
  saveVersionSettings,
});
