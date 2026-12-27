import { Audio, AVPlaybackStatusSuccess } from 'expo-av';
import type { AudioTrack } from '../types';

export interface AudioClockState {
  isPlaying: boolean;
  masterMs: number;
  masterTrackId: string | null;
}

type ClockListener = (s: AudioClockState) => void;

type Loaded = {
  track: AudioTrack;
  sound: Audio.Sound;
  durationMs: number;
};

/**
 * Multi-track playback engine.
 * Master clock comes from the primary audible track's playback position (to avoid drift).
 * Other tracks are seeked/started/stopped relative to master.
 */
export class AudioEngine {
  private loaded = new Map<string, Loaded>();
  private listeners = new Set<ClockListener>();
  private state: AudioClockState = { isPlaying: false, masterMs: 0, masterTrackId: null };
  private tracks: AudioTrack[] = [];
  private fps = 12;
  private masterVolume = 1;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;

  setTracks(tracks: AudioTrack[], fps: number) {
    this.tracks = tracks;
    this.fps = Math.max(1, fps || 12);
  }

  getState(): AudioClockState { return this.state; }

  subscribe(fn: ClockListener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private emit(patch: Partial<AudioClockState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn(this.state);
  }

  private async ensureLoaded(track: AudioTrack): Promise<Loaded | null> {
    const existing = this.loaded.get(track.id);
    if (existing) {
      if (existing.track.uri !== track.uri) {
        try { await existing.sound.unloadAsync(); } catch {}
        this.loaded.delete(track.id);
      } else {
        existing.track = track;
        return existing;
      }
    }
    try {
      const { sound, status } = await Audio.Sound.createAsync(
        { uri: track.uri },
        { shouldPlay: false, volume: this.computeTrackVolume(track), positionMillis: 0 },
      );
      const durationMs = (status as AVPlaybackStatusSuccess).durationMillis ?? 0;
      const loaded: Loaded = { track, sound, durationMs };
      this.loaded.set(track.id, loaded);
      return loaded;
    } catch (e) {
      console.warn('[AudioEngine] load failed', track.uri, e);
      return null;
    }
  }

  private computeTrackVolume(track: AudioTrack): number {
    if (track.muted) return 0;
    const soloed = this.tracks.some((t) => (t as any).solo);
    if (soloed && !(track as any).solo) return 0;
    return Math.max(0, Math.min(1, (track.volume ?? 1) * this.masterVolume));
  }

  private audibleTracks(): AudioTrack[] {
    const soloed = this.tracks.some((t) => (t as any).solo);
    return this.tracks.filter((t) => {
      if (!t.uri) return false;
      if (t.muted) return false;
      if (soloed && !(t as any).solo) return false;
      return true;
    });
  }

  private pickMaster(tracks: AudioTrack[]): AudioTrack | null {
    const audible = tracks.length ? tracks : this.audibleTracks();
    if (audible.length === 0) return null;
    // Prefer voice, then first.
    return audible.find((t) => t.type === 'voice') ?? audible[0];
  }

  private frameToMs(frame: number): number { return (frame / this.fps) * 1000; }
  private msToFrame(ms: number): number { return Math.floor((ms / 1000) * this.fps); }

  /** Convert global project timeline ms to track-local position ms. */
  projectMsToTrackMs(track: AudioTrack, projectMs: number): number {
    const trackStartMs = this.frameToMs(track.startFrame) + (track.offsetMs || 0);
    return projectMs - trackStartMs;
  }

  async preload(tracks: AudioTrack[], fps: number) {
    this.setTracks(tracks, fps);
    for (const t of tracks) { await this.ensureLoaded(t); }
    // unload removed
    for (const [id, l] of this.loaded) {
      if (!tracks.some((t) => t.id === id)) {
        try { await l.sound.unloadAsync(); } catch {}
        this.loaded.delete(id);
      }
    }
  }

  async playFromProjectMs(projectMs: number): Promise<void> {
    if (this.disposed) return;
    const audible = this.audibleTracks();
    const master = this.pickMaster(audible);
    this.state.masterTrackId = master?.id ?? null;

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    for (const t of this.tracks) {
      const loaded = await this.ensureLoaded(t);
      if (!loaded) continue;
      const vol = this.computeTrackVolume(t);
      const localMs = this.projectMsToTrackMs(t, projectMs);
      const dur = loaded.durationMs || 0;
      const inRange = localMs >= 0 && (dur <= 0 || localMs < dur + 2000);
      try {
        await loaded.sound.setVolumeAsync(vol);
        if (vol > 0 && inRange) {
          const pos = Math.max(0, Math.min(localMs, dur > 0 ? dur : localMs));
          await loaded.sound.setPositionAsync(pos);
          await loaded.sound.playAsync();
        } else {
          await loaded.sound.setPositionAsync(Math.max(0, localMs));
          await loaded.sound.pauseAsync();
        }
      } catch (e) { console.warn('[AudioEngine] play track failed', e); }
    }

    this.emit({ isPlaying: true, masterMs: projectMs, masterTrackId: master?.id ?? null });
    this.startPolling();
  }

  async pause(): Promise<void> {
    this.stopPolling();
    for (const [, l] of this.loaded) {
      try { await l.sound.pauseAsync(); } catch {}
    }
    this.emit({ isPlaying: false });
  }

  async seekProjectMs(projectMs: number): Promise<void> {
    this.emit({ masterMs: Math.max(0, projectMs) });
    for (const t of this.tracks) {
      const l = this.loaded.get(t.id);
      if (!l) continue;
      const localMs = this.projectMsToTrackMs(t, projectMs);
      const dur = l.durationMs || 0;
      const clamped = Math.max(0, dur > 0 ? Math.min(localMs, dur) : localMs);
      try { await l.sound.setPositionAsync(clamped); } catch {}
    }
  }

  async stop(): Promise<void> {
    this.stopPolling();
    for (const [, l] of this.loaded) {
      try { await l.sound.stopAsync(); await l.sound.setPositionAsync(0); } catch {}
    }
    this.emit({ isPlaying: false, masterMs: 0 });
  }

  async setMasterVolume(v: number): Promise<void> {
    this.masterVolume = Math.max(0, Math.min(1, v));
    for (const t of this.tracks) {
      const l = this.loaded.get(t.id);
      if (!l) continue;
      try { await l.sound.setVolumeAsync(this.computeTrackVolume(t)); } catch {}
    }
  }

  async applyTrackVolumes(tracks: AudioTrack[]): Promise<void> {
    this.tracks = tracks;
    for (const t of tracks) {
      const l = this.loaded.get(t.id);
      if (!l) continue;
      try { await l.sound.setVolumeAsync(this.computeTrackVolume(t)); } catch {}
    }
  }

  private startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => { void this.poll(); }, 66); // ~15Hz, frame calc is quantized anyway
  }
  private stopPolling() {
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; }
  }

  private async poll() {
    if (!this.state.isPlaying || this.disposed) return;
    const master = this.pickMaster(this.audibleTracks());
    if (!master) {
      // No audible audio: advance by wall clock fallback.
      const next = this.state.masterMs + 66;
      this.emit({ masterMs: next, masterTrackId: null });
      return;
    }
    const loaded = this.loaded.get(master.id);
    if (!loaded) { this.emit({ masterMs: this.state.masterMs + 66 }); return; }
    try {
      const st = await loaded.sound.getStatusAsync();
      if (!st.isLoaded) return;
      const s = st as AVPlaybackStatusSuccess;
      const localMs = s.positionMillis ?? 0;
      const trackStartMs = this.frameToMs(master.startFrame) + (master.offsetMs || 0);
      const projectMs = trackStartMs + localMs;
      this.emit({ masterMs: projectMs, masterTrackId: master.id });

      // Stop other tracks that entered range / pause those out of range.
      for (const t of this.tracks) {
        if (t.id === master.id) continue;
        const l = this.loaded.get(t.id);
        if (!l) continue;
        const tLocal = this.projectMsToTrackMs(t, projectMs);
        const vol = this.computeTrackVolume(t);
        const dur = l.durationMs || 0;
        const inRange = tLocal >= -150 && (dur <= 0 || tLocal < dur);
        try {
          if (vol > 0 && inRange) {
            const ts = await l.sound.getStatusAsync();
            if (ts.isLoaded && !(ts as AVPlaybackStatusSuccess).isPlaying) {
              await l.sound.setPositionAsync(Math.max(0, tLocal));
              await l.sound.playAsync();
            }
          } else {
            const ts = await l.sound.getStatusAsync();
            if (ts.isLoaded && (ts as AVPlaybackStatusSuccess).isPlaying) {
              await l.sound.pauseAsync();
            }
          }
        } catch {}
      }

      if (s.didJustFinish && !s.isLooping) {
        // Master finished: keep playing if other tracks remain? simplest: stop.
        const anyOtherPlaying = this.audibleTracks().some((t) => t.id !== master.id);
        if (!anyOtherPlaying) await this.pause();
      }
    } catch {}
  }

  async dispose(): Promise<void> {
    this.disposed = true;
    this.stopPolling();
    for (const [, l] of this.loaded) {
      try { await l.sound.unloadAsync(); } catch {}
    }
    this.loaded.clear();
    this.listeners.clear();
  }
}

export const audioEngine = new AudioEngine();
