import * as FileSystem from 'expo-file-system';

export type Pt = { x: number; y: number };
export type Stroke = { points: Pt[]; color: string; size: number; opacity: number; erase: boolean };
export type Frame = { id: string; strokes: Stroke[] };
export type Layer = { id: string; name: string; visible: boolean; locked: boolean; opacity: number };
export type Project = {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: 12 | 24;
  createdAt: number;
  updatedAt: number;
  frames: Frame[];
  layers?: Layer[]; // optional for compatibility
};

const PROJECTS_DIR = (FileSystem.documentDirectory || '') + 'projects/';

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(PROJECTS_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(PROJECTS_DIR, { intermediates: true });
}

export async function saveProject(project: Project): Promise<void> {
  await ensureDir();
  const uri = PROJECTS_DIR + project.id + '.json';
  const payload: Project = { ...project, updatedAt: Date.now() };
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(payload));
}

export async function loadProject(id: string): Promise<Project | null> {
  try {
    const uri = PROJECTS_DIR + id + '.json';
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return null;
    return JSON.parse(await FileSystem.readAsStringAsync(uri)) as Project;
  } catch {
    return null;
  }
}

export async function loadAllProjects(): Promise<Project[]> {
  try {
    await ensureDir();
    const files = await FileSystem.readDirectoryAsync(PROJECTS_DIR);
    const projects: Project[] = [];
    for (const f of files) {
      if (!f.endsWith('.json')) continue;
      try {
        const raw = await FileSystem.readAsStringAsync(PROJECTS_DIR + f);
        projects.push(JSON.parse(raw) as Project);
      } catch {
        // skip bad file
      }
    }
    return projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export async function deleteProjectFile(id: string): Promise<void> {
  const uri = PROJECTS_DIR + id + '.json';
  const info = await FileSystem.getInfoAsync(uri);
  if (info.exists) await FileSystem.deleteAsync(uri, { idempotent: true });
}
