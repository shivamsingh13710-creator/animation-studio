import { create } from 'zustand';
import type { AudioTrack } from '../types';

interface AudioStoreState {
  activeAudioTrackId: string | null;
  isAudioPlaying: boolean;
  audioClockMs: number;
  masterVolume: number;
  waveformCache: Record<string, number[]>; // key: uri or trackId

  setActiveAudioTrack: (id: string | null) => void;
  setAudioPlaying: (playing: boolean) => void;
  setAudioClockMs: (ms: number) => void;
  setMasterVolume: (v: number) => void;
  setWaveform: (key: string, peaks: number[]) => void;
  clear: () => void;
}

export const useAudioStore = create<AudioStoreState>()((set) => ({
  activeAudioTrackId: null,
  isAudioPlaying: false,
  audioClockMs: 0,
  masterVolume: 1,
  waveformCache: {},

  setActiveAudioTrack: (id) => set({ activeAudioTrackId: id }),
  setAudioPlaying: (isAudioPlaying) => set({ isAudioPlaying }),
  setAudioClockMs: (audioClockMs) => set({ audioClockMs: Math.max(0, audioClockMs) }),
  setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(1, masterVolume)) }),
  setWaveform: (key, peaks) => set((s) => ({ waveformCache: { ...s.waveformCache, [key]: peaks } })),
  clear: () => set({ activeAudioTrackId: null, isAudioPlaying: false, audioClockMs: 0 }),
}));
