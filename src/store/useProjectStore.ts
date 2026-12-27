import { create } from 'zustand';

import type { FPS, PresetCategory, Project, ProjectMeta } from '../types';
import { CANVAS_MAX_SIZE, CANVAS_MIN_SIZE } from '../types';
import { cloneProjectDocument, createEmptyFrame } from '../utils/factories';
import { uid } from '../utils/id';
import { deleteProjectFiles, ensureProjectDirs, loadProject, loadProjectIndex, saveProject, saveProjectIndex } from '../utils/storage';

export interface CreateProjectInput {
  name: string;
  width: number;
  height: number;
  fps: FPS;
  presetType?: PresetCategory;
  dpi?: number;
}

export interface DuplicateResult { id: string | null; error?: string; }

interface ProjectStoreState {
  projects: ProjectMeta[];
  loaded: boolean;
  activeProject: Project | null;
  loadProjects: () => void;
  refreshProjects: () => void;
  createProject: (input: CreateProjectInput) => Promise<string>;
  renameProject: (projectId: string, name: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  removeProject: (projectId: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<DuplicateResult>;
  upsertMeta: (meta: ProjectMeta) => void;
  openProject: (id: string) => Promise<void>;
  closeProject: () => void;
  updateActiveProject: (project: Project) => Promise<void>;
}

function clampInt(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? Math.round(value) : min;
  return Math.min(max, Math.max(min, n));
}
function sanitizeName(name: string): string { return name.trim().slice(0, 48) || 'Untitled Project'; }
function sortMetas(list: ProjectMeta[]): ProjectMeta[] { return [...list].sort((a, b) => b.updatedAt - a.updatedAt); }

function metaFromProject(project: Project, coverUri?: string): ProjectMeta {
  return {
    id: project.id, name: project.name, width: project.width, height: project.height, fps: project.fps,
    presetType: project.presetType, createdAt: project.createdAt, updatedAt: project.updatedAt,
    frameCount: project.frames.length, coverUri,
  };
}

function commitList(set: (partial: Partial<ProjectStoreState>) => void, list: ProjectMeta[]): ProjectMeta[] {
  const sorted = sortMetas(list);
  saveProjectIndex(sorted);
  set({ projects: sorted, loaded: true });
  return sorted;
}

export const useProjectStore = create<ProjectStoreState>()((set, get) => ({
  projects: [],
  loaded: false,
  activeProject: null,

  loadProjects: () => { set({ projects: loadProjectIndex(), loaded: true }); },
  refreshProjects: () => { set({ projects: loadProjectIndex(), loaded: true }); },

  createProject: async (input) => {
    const now = Date.now();
    const projectId = uid('p');
    const project: Project = {
      id: projectId,
      name: sanitizeName(input.name),
      width: clampInt(input.width, CANVAS_MIN_SIZE, CANVAS_MAX_SIZE),
      height: clampInt(input.height, CANVAS_MIN_SIZE, CANVAS_MAX_SIZE),
      fps: input.fps === 24 ? 24 : 12,
      presetType: input.presetType ?? 'animation',
      dpi: input.dpi,
      createdAt: now,
      updatedAt: now,
      frames: [createEmptyFrame()],
      audioTracks: [],
    };

    try {
      await ensureProjectDirs(projectId);
      await saveProject(project);
    } catch (error) {
      await deleteProjectFiles(projectId);
      throw error;
    }

    commitList(set, [metaFromProject(project), ...get().projects.filter((p) => p.id !== projectId)]);
    return projectId;
  },

  renameProject: async (projectId, name) => {
    const clean = sanitizeName(name);
    const source = await loadProject(projectId);
    if (!source) throw new Error('Project file nahi mila.');
    const updated: Project = { ...source, name: clean, updatedAt: Date.now() };
    await saveProject(updated);
    const existing = get().projects.find((p) => p.id === projectId);
    if (existing) {
      commitList(set, get().projects.map((p) => (p.id === projectId ? { ...existing, name: clean, updatedAt: updated.updatedAt, frameCount: updated.frames.length } : p)));
    } else {
      commitList(set, [metaFromProject(updated), ...get().projects]);
    }
  },

  deleteProject: async (projectId) => {
    commitList(set, get().projects.filter((p) => p.id !== projectId));
    await deleteProjectFiles(projectId);
    if (get().activeProject?.id === projectId) set({ activeProject: null });
  },
  removeProject: async (projectId) => {
    await get().deleteProject(projectId);
  },

  duplicateProject: async (projectId) => {
    const source = await loadProject(projectId);
    if (!source) return { id: null, error: 'Project file nahi mila. Shayad wo delete ho chuka hai.' };
    const newId = uid('p');
    const existingNames = new Set(get().projects.map((p) => p.name.toLowerCase()));
    let copyName = `${source.name} Copy`;
    let n = 2;
    while (existingNames.has(copyName.toLowerCase())) { copyName = `${source.name} Copy ${n}`; n += 1; }
    try {
      await ensureProjectDirs(newId);
      const copy = cloneProjectDocument(source, newId, copyName, Date.now());
      await saveProject(copy);
      commitList(set, [metaFromProject(copy), ...get().projects.filter((p) => p.id !== newId)]);
      return { id: newId };
    } catch (error) {
      console.warn('[projects] duplicate failed', error);
      await deleteProjectFiles(newId);
      return { id: null, error: 'Duplicate nahi ho paya. Storage space check karein.' };
    }
  },

  upsertMeta: (meta) => {
    const list = get().projects;
    const exists = list.some((p) => p.id === meta.id);
    const next = exists ? list.map((p) => (p.id === meta.id ? { ...meta, coverUri: meta.coverUri ?? p.coverUri } : p)) : [meta, ...list];
    commitList(set, next);
  },

  // Phase 2 compat API (used by some alternate screens/snippets)
  openProject: async (id) => {
    const project = await loadProject(id);
    if (project) {
      commitList(set, [metaFromProject(project), ...get().projects.filter((p) => p.id !== id)]);
      set({ activeProject: project });
    }
  },
  closeProject: () => set({ activeProject: null }),
  updateActiveProject: async (project) => {
    await saveProject(project);
    commitList(set, [metaFromProject(project), ...get().projects.filter((p) => p.id !== project.id)]);
    set({ activeProject: project });
  },
}));
