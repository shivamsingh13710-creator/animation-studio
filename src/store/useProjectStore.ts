import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AnimationProject, CanvasPreset } from '../types';
import {
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_DURATION_SECONDS,
  DEFAULT_FPS,
} from '../utils/presets';
import { projectStorage } from '../utils/storage';

interface ProjectStore {
  projects: AnimationProject[];
  createProject: (name: string, preset: CanvasPreset) => AnimationProject;
  removeProject: (id: string) => void;
}

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set) => ({
      projects: [],
      createProject: (name, preset) => {
        const now = new Date().toISOString();
        const project: AnimationProject = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name,
          presetId: preset.id,
          width: preset.width,
          height: preset.height,
          fps: DEFAULT_FPS,
          durationSeconds: DEFAULT_DURATION_SECONDS,
          backgroundColor: DEFAULT_BACKGROUND_COLOR,
          createdAt: now,
          updatedAt: now,
        };

        set((state) => ({ projects: [project, ...state.projects] }));
        return project;
      },
      removeProject: (id) =>
        set((state) => ({
          projects: state.projects.filter((project) => project.id !== id),
        })),
    }),
    {
      name: 'animation-studio-projects',
      storage: createJSONStorage(() => projectStorage),
    },
  ),
);
