import React, { useState, useEffect, useRef } from 'react';
import type { Project } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { ProjectContext, type StorageMode } from './context';
import { navigate } from '../utils/navigate';
import { withDate } from '../utils/date';
import { loadDiskProjects, saveDiskProject, removeDiskProject } from './diskApi';

const SAVE_DELAY_MS = 300;
const MIGRATED_KEY = 'moneySplitter_diskMigrated';

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem('moneySplitter_projects');
    return saved ? JSON.parse(saved) : [];
  });
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(() => {
    return window.location.hash.slice(1) || null;
  });

  const [storage, setStorage] = useState<StorageMode>('pending');
  const [saveError, setSaveError] = useState(false);
  // What the disk is known to hold, id -> JSON. The diff against this decides what to write.
  const synced = useRef(new Map<string, string>());
  // Disk writes run one at a time, so an older save can never land after a newer one.
  const queue = useRef<Promise<void>>(Promise.resolve());

  // Ask the dev server whether disk storage is on. If not (static build, nothing configured), stay in
  // the browser. If the disk is empty, whatever is in localStorage is uploaded once by the sync below.
  useEffect(() => {
    let cancelled = false;
    loadDiskProjects().then(disk => {
      if (cancelled) return;
      if (!disk) {
        setStorage('browser');
        return;
      }
      synced.current = new Map(disk.map(p => [p.id, JSON.stringify(p)]));
      // Upload what is in the browser only the first time. After that an empty disk means the user
      // deleted everything, and the old browser copy must not come back.
      const migrated = localStorage.getItem(MIGRATED_KEY) === '1';
      if (disk.length > 0 || migrated) setProjects(disk);
      localStorage.setItem(MIGRATED_KEY, '1');
      setStorage('disk');
    });
    return () => { cancelled = true; };
  }, []);

  // In the browser, localStorage is the store. In disk mode it is left alone, as the pre-migration copy.
  useEffect(() => {
    if (storage === 'disk') return;
    localStorage.setItem('moneySplitter_projects', JSON.stringify(projects));
  }, [projects, storage]);

  useEffect(() => {
    if (storage !== 'disk') return;
    const run = (keepalive: boolean) => {
      queue.current = queue.current.then(async () => {
        const next = new Map(projects.map(p => [p.id, JSON.stringify(p)]));
        try {
          for (const [id, json] of next) {
            if (synced.current.get(id) === json) continue;
            await saveDiskProject(id, json, keepalive);
            synced.current.set(id, json);
          }
          for (const id of [...synced.current.keys()]) {
            if (next.has(id)) continue;
            await removeDiskProject(id);
            synced.current.delete(id);
          }
          setSaveError(false);
        } catch {
          setSaveError(true);
        }
      });
    };
    const timer = setTimeout(() => run(false), SAVE_DELAY_MS);
    const onPageHide = () => { clearTimeout(timer); run(true); };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [projects, storage]);

  useEffect(() => {
    const handlePopState = () => {
      setActiveProjectIdState(window.location.hash.slice(1) || null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const setActiveProjectId = (id: string | null) => {
    navigate(id ? '#' + id : location.pathname);
    setActiveProjectIdState(id);
  };

  const activeProject = projects.find(p => p.id === activeProjectId) || null;

  const createProject = (name: string, date = '') => {
    const newProject: Project = {
      id: uuidv4(),
      name,
      date: withDate(new Date().toISOString(), date),
      friends: [
        { id: uuidv4(), name: 'Hazriq' },
        { id: uuidv4(), name: 'Friend 2' }
      ],
      receipts: [],
      tags: []
    };
    setProjects(prev => [...prev, newProject]);
    setActiveProjectId(newProject.id);
  };

  const deleteProject = (id: string) => {
    setProjects(prev => prev.filter(p => p.id !== id));
    if (activeProjectId === id) setActiveProjectId(null);
  };

  const importProject = (project: Project) => {
    if (!project.id || !project.name || !project.friends || !project.receipts) {
      alert("Invalid project file.");
      return;
    }
    setProjects(prev => [...prev.filter(p => p.id !== project.id), project]);
    setActiveProjectId(project.id);
  };

  const updateProject = (updatedProject: Project) => {
    setProjects(prev => prev.map(p => p.id === updatedProject.id ? updatedProject : p));
  };

  return (
    <ProjectContext.Provider value={{
      projects,
      storage,
      saveError,
      activeProject,
      createProject,
      setActiveProject: setActiveProjectId,
      deleteProject,
      importProject,
      updateProject
    }}>
      {children}
    </ProjectContext.Provider>
  );
};
