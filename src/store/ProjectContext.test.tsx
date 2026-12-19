import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { ProjectProvider } from './ProjectContext';
import { useProject } from './useProject';
import type { Project } from '../types';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ProjectProvider>{children}</ProjectProvider>
);

// By default there is no API, so every test below runs in plain localStorage mode.
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('no api')));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('createProject', () => {
  it('adds a project with the given name', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Bali Trip'); });
    expect(result.current.projects).toHaveLength(1);
    expect(result.current.projects[0].name).toBe('Bali Trip');
  });

  it('activates the new project immediately', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('KL Dinner'); });
    expect(result.current.activeProject?.name).toBe('KL Dinner');
  });

  it('seeds two default friends', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Test'); });
    expect(result.current.activeProject?.friends).toHaveLength(2);
  });

  it('starts with an empty receipts array', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Test'); });
    expect(result.current.activeProject?.receipts).toEqual([]);
  });

  it('accumulates multiple projects', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Trip 1'); });
    act(() => { result.current.createProject('Trip 2'); });
    expect(result.current.projects).toHaveLength(2);
  });

  it('dates the project today unless a day is given', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 2, 5, 9, 0));
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Today'); });
    act(() => { result.current.createProject('Earlier', '2026-02-27'); });
    expect(result.current.projects.map(p => p.date)).toEqual([
      new Date(2026, 2, 5, 9, 0).toISOString(),
      new Date(2026, 1, 27, 9, 0).toISOString(),
    ]);
  });
});

describe('deleteProject', () => {
  it('removes the project from the list', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('To Delete'); });
    const id = result.current.projects[0].id;
    act(() => { result.current.deleteProject(id); });
    expect(result.current.projects).toHaveLength(0);
  });

  it('clears activeProject when deleting the active one', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Active'); });
    const id = result.current.projects[0].id;
    act(() => { result.current.deleteProject(id); });
    expect(result.current.activeProject).toBeNull();
  });

  it('does not clear activeProject when deleting a different project', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Keep'); });
    act(() => { result.current.createProject('Remove'); });
    const keepId = result.current.projects[0].id;
    const removeId = result.current.projects[1].id;
    act(() => { result.current.setActiveProject(keepId); });
    act(() => { result.current.deleteProject(removeId); });
    expect(result.current.activeProject?.name).toBe('Keep');
  });
});

describe('updateProject', () => {
  it('updates the project name', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Original'); });
    const project = result.current.projects[0];
    act(() => { result.current.updateProject({ ...project, name: 'Renamed' }); });
    expect(result.current.projects[0].name).toBe('Renamed');
  });

  it('does not affect other projects', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('One'); });
    act(() => { result.current.createProject('Two'); });
    const first = result.current.projects[0];
    act(() => { result.current.updateProject({ ...first, name: 'One Updated' }); });
    expect(result.current.projects[1].name).toBe('Two');
  });

  it('can add a receipt to a project', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Dinner'); });
    const project = result.current.projects[0];
    const newReceipt = { id: 'r1', name: 'Cafe', expectedTotal: 50, taxPercentage: 0, items: [] };
    act(() => { result.current.updateProject({ ...project, receipts: [newReceipt] }); });
    expect(result.current.projects[0].receipts).toHaveLength(1);
  });
});

describe('importProject', () => {
  it('imports a valid project and activates it', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    const imported: Project = {
      id: 'imported-1',
      name: 'Shared Trip',
      date: new Date().toISOString(),
      friends: [{ id: 'f1', name: 'Alice' }],
      receipts: [],
      tags: [],
    };
    act(() => { result.current.importProject(imported); });
    expect(result.current.projects).toHaveLength(1);
    expect(result.current.activeProject?.id).toBe('imported-1');
  });

  it('replaces an existing project with the same id', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Original'); });
    const existingId = result.current.projects[0].id;
    const replacement: Project = {
      id: existingId,
      name: 'Replaced',
      date: new Date().toISOString(),
      friends: [],
      receipts: [],
    };
    act(() => { result.current.importProject(replacement); });
    expect(result.current.projects).toHaveLength(1);
    expect(result.current.projects[0].name).toBe('Replaced');
  });
});

describe('localStorage persistence', () => {
  it('persists projects on change', () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    act(() => { result.current.createProject('Persisted'); });
    const stored = JSON.parse(localStorage.getItem('moneySplitter_projects') ?? '[]');
    expect(stored[0].name).toBe('Persisted');
  });

  it('restores projects from localStorage on mount', () => {
    const saved: Project[] = [{
      id: 'saved-1', name: 'From Storage', date: new Date().toISOString(),
      friends: [], receipts: [], tags: [],
    }];
    localStorage.setItem('moneySplitter_projects', JSON.stringify(saved));
    const { result } = renderHook(() => useProject(), { wrapper });
    expect(result.current.projects[0].name).toBe('From Storage');
  });

  it('restores activeProjectId from URL hash on mount', () => {
    const saved: Project[] = [{
      id: 'active-id', name: 'Was Active', date: new Date().toISOString(),
      friends: [], receipts: [],
    }];
    localStorage.setItem('moneySplitter_projects', JSON.stringify(saved));
    window.location.hash = 'active-id';
    const { result } = renderHook(() => useProject(), { wrapper });
    expect(result.current.activeProject?.name).toBe('Was Active');
  });
});

describe('disk storage', () => {
  const stored = (id: string, name: string): Project => ({
    id, name, date: '2026-01-01T00:00:00.000Z', friends: [], receipts: [], tags: [],
  });

  // A tiny in-memory stand-in for the dev server's /api.
  const fakeApi = (files: Record<string, Project>) => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url}`);
      const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
      if (url === '/api/storage') return json({ enabled: true });
      if (url === '/api/projects') return json({ projects: Object.values(files) });
      const id = decodeURIComponent(url.replace('/api/projects/', ''));
      if (method === 'PUT') files[id] = JSON.parse(init!.body as string);
      if (method === 'DELETE') delete files[id];
      return json({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    return { calls, files };
  };

  it('loads projects from disk instead of the browser', async () => {
    fakeApi({ a: stored('a', 'From Disk') });
    localStorage.setItem('moneySplitter_projects', JSON.stringify([stored('b', 'From Browser')]));
    const { result } = renderHook(() => useProject(), { wrapper });
    await waitFor(() => expect(result.current.storage).toBe('disk'));
    expect(result.current.projects.map(p => p.name)).toEqual(['From Disk']);
  });

  it('uploads browser projects once when the disk is empty, and leaves localStorage alone', async () => {
    const { files } = fakeApi({});
    localStorage.setItem('moneySplitter_projects', JSON.stringify([stored('b', 'Old Trip')]));
    const { result } = renderHook(() => useProject(), { wrapper });
    await waitFor(() => expect(result.current.storage).toBe('disk'));
    await waitFor(() => expect(files.b?.name).toBe('Old Trip'), { timeout: 2000 });
    expect(JSON.parse(localStorage.getItem('moneySplitter_projects')!)).toHaveLength(1);
  });

  it('does not bring the browser copy back after everything was deleted from disk', async () => {
    fakeApi({});
    localStorage.setItem('moneySplitter_diskMigrated', '1');
    localStorage.setItem('moneySplitter_projects', JSON.stringify([stored('b', 'Stale')]));
    const { result } = renderHook(() => useProject(), { wrapper });
    await waitFor(() => expect(result.current.storage).toBe('disk'));
    expect(result.current.projects).toEqual([]);
  });

  it('writes only the project that changed, and deletes removed ones', async () => {
    const { calls, files } = fakeApi({ a: stored('a', 'One'), b: stored('b', 'Two') });
    const { result } = renderHook(() => useProject(), { wrapper });
    await waitFor(() => expect(result.current.storage).toBe('disk'));
    act(() => { result.current.updateProject({ ...result.current.projects[0], name: 'One v2' }); });
    await waitFor(() => expect(files.a.name).toBe('One v2'), { timeout: 2000 });
    act(() => { result.current.deleteProject('b'); });
    await waitFor(() => expect(files.b).toBeUndefined(), { timeout: 2000 });
    expect(calls.filter(c => c.startsWith('PUT'))).toEqual(['PUT /api/projects/a']);
    expect(calls).toContain('DELETE /api/projects/b');
  });

  it('reports a save error when the write fails', async () => {
    fakeApi({ a: stored('a', 'One') });
    const base = vi.mocked(fetch).getMockImplementation()!;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? { ok: false, status: 500, json: async () => ({}) } : base(url, init)));
    const { result } = renderHook(() => useProject(), { wrapper });
    await waitFor(() => expect(result.current.storage).toBe('disk'));
    act(() => { result.current.updateProject({ ...result.current.projects[0], name: 'Changed' }); });
    await waitFor(() => expect(result.current.saveError).toBe(true), { timeout: 2000 });
  });

  it('falls back to the browser when the API is not there', async () => {
    const { result } = renderHook(() => useProject(), { wrapper });
    await waitFor(() => expect(result.current.storage).toBe('browser'));
  });
});
