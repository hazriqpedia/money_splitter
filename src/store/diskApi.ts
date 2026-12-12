import type { Project } from '../types';

/**
 * Client for the optional local disk storage (`server/dataPlugin.ts`). Only same-origin `/api` calls.
 * Returns null from `loadDiskProjects` when the feature is off or the API is not there (static build).
 */
export async function loadDiskProjects(): Promise<Project[] | null> {
  try {
    const status = await fetch('/api/storage');
    if (!status.ok || !(await status.json()).enabled) return null;
    const res = await fetch('/api/projects');
    if (!res.ok) return null;
    return (await res.json()).projects as Project[];
  } catch {
    return null;
  }
}

export async function saveDiskProject(id: string, json: string, keepalive = false): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: json,
    keepalive,
  });
  if (!res.ok) throw new Error(`Save failed (${res.status})`);
}

export async function removeDiskProject(id: string): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`Delete failed (${res.status})`);
}
