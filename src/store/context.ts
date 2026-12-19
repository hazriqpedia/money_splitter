import { createContext } from 'react';
import type { Project } from '../types';

/** pending: still checking; disk: saved as files in the data folder; browser: saved in localStorage. */
export type StorageMode = 'pending' | 'disk' | 'browser';

export interface ProjectContextType {
  projects: Project[];
  storage: StorageMode;
  saveError: boolean;
  activeProject: Project | null;
  createProject: (name: string, date?: string) => void;
  setActiveProject: (id: string | null) => void;
  deleteProject: (id: string) => void;
  importProject: (project: Project) => void;
  updateProject: (project: Project) => void;
}

export const ProjectContext = createContext<ProjectContextType | undefined>(undefined);
