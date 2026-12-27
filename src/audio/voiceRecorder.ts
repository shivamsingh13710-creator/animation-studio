import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

export type RecorderState = 'idle' | 'recording' | 'stopped';

export interface RecordingResult {
  uri: string;
  durationMs: number;
}

export class VoiceRecorder {
  private recording: Audio.Recording | null = null;
  private startedAt = 0;

  async start(): Promise<void> {
    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Microphone permission denied. Settings se mic permission allow karein.');
    }
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    const rec = new Audio.Recording();
    await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
    await rec.startAsync();
    this.recording = rec;
    this.startedAt = Date.now();
  }

  async stop(): Promise<RecordingResult> {
    const rec = this.recording;
    if (!rec) throw new Error('No active recording.');
    await rec.stopAndUnloadAsync();
    const uri = rec.getURI();
    const status = await rec.getStatusAsync();
    const durationMs = (status.durationMillis && status.durationMillis > 0)
      ? status.durationMillis
      : Math.max(0, Date.now() - this.startedAt);
    this.recording = null;

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    if (!uri) throw new Error('Recording file save nahi ho payi.');
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) throw new Error('Recording file missing hai.');
    return { uri, durationMs };
  }

  async cancel(): Promise<void> {
    const rec = this.recording;
    if (!rec) return;
    try { await rec.stopAndUnloadAsync(); } catch {}
    const uri = rec.getURI();
    this.recording = null;
    if (uri) {
      try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}
    }
  }

  isRecording(): boolean {
    return this.recording !== null;
  }
}

export function makeRecordingFileName(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `voice_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.m4a`;
}
