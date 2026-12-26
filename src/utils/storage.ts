import { File, Paths } from 'expo-file-system';
import { createMMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';
import type { AnimationProject } from '../types';

const mmkv = createMMKV({ id: 'animation-studio' });

export const projectStorage: StateStorage = {
  getItem: (name) => mmkv.getString(name) ?? null,
  setItem: (name, value) => mmkv.set(name, value),
  removeItem: (name) => mmkv.remove(name),
};

export function exportProject(project: AnimationProject): string {
  const file = new File(Paths.document, `${project.id}.json`);
  file.write(JSON.stringify(project, null, 2));
  return file.uri;
}
