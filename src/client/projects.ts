export interface ProjectStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface SavedProject {
  id: string;
  t: string;
  ts: number;
  h: string;
}

export const PROJECTS_KEY = "pb_works";
export const MAX_SAVED_PROJECTS = 8;

export function readProjects(storage: ProjectStorage): SavedProject[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(PROJECTS_KEY) || "[]");
    return Array.isArray(value) ? value.filter((item): item is SavedProject =>
      !!item && typeof item === "object" &&
      typeof (item as SavedProject).id === "string" &&
      typeof (item as SavedProject).h === "string"
    ) : [];
  } catch {
    return [];
  }
}

export function writeProjects(storage: ProjectStorage, projects: SavedProject[]): boolean {
  try {
    storage.setItem(PROJECTS_KEY, JSON.stringify(projects));
    return true;
  } catch {
    try {
      storage.setItem(PROJECTS_KEY, JSON.stringify(projects.slice(0, 3)));
      return true;
    } catch {
      return false;
    }
  }
}

export function saveProject(
  storage: ProjectStorage,
  id: string,
  html: string,
  timestamp = Date.now(),
): boolean {
  if (!id || !html) return false;
  const title = (html.match(/<title[^>]*>([^<]{1,60})/i) || [])[1]?.trim() || "صفحة بلا عنوان";
  const projects = readProjects(storage).filter((project) => project.id !== id);
  projects.unshift({ id, t: title, ts: timestamp, h: html });
  return writeProjects(storage, projects.slice(0, MAX_SAVED_PROJECTS));
}

export function deleteProject(storage: ProjectStorage, id: string): boolean {
  return writeProjects(storage, readProjects(storage).filter((project) => project.id !== id));
}

export function findProject(storage: ProjectStorage, id: string): SavedProject | null {
  return readProjects(storage).find((project) => project.id === id) || null;
}

export const paperProjects = Object.freeze({
  PROJECTS_KEY,
  MAX_SAVED_PROJECTS,
  readProjects,
  writeProjects,
  saveProject,
  deleteProject,
  findProject,
});
