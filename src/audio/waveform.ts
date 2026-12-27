import * as FileSystem from 'expo-file-system';

export type WaveformPeaks = number[]; // 0..1

const WAVEFORM_BUCKETS = 200;

function clamp01(v: number): number { return Math.max(0, Math.min(1, v)); }

/**
 * Best-effort peak extraction.
 * - WAV (PCM 16-bit): parses data chunk and computes bucket peaks (real).
 * - Other formats: falls back to a lightweight synthetic waveform seeded by file size
 *   so UI remains stable; real decode can be swapped for ffmpeg-based extraction.
 */
export async function extractWaveformPeaks(uri: string, buckets = WAVEFORM_BUCKETS): Promise<WaveformPeaks> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return makeFallbackPeaks(buckets, 1);

    // Read a limited prefix for header detection; for wav we may read more.
    const lower = uri.toLowerCase();
    if (lower.endsWith('.wav')) {
      const wav = await tryDecodeWavPeaks(uri, buckets);
      if (wav && wav.length > 0) return wav;
    }

    // Fallback: seeded by size (and optional hash of uri) for stable display.
    const size = (info as any).size ?? 1024;
    return makeFallbackPeaks(buckets, size, uri);
  } catch {
    return makeFallbackPeaks(buckets, 1, uri);
  }
}

async function tryDecodeWavPeaks(uri: string, buckets: number): Promise<WaveformPeaks | null> {
  try {
    // Read as base64 then decode bytes in chunks logic. For large files this is memory-heavy,
    // so cap read size by using fetch on file:// (works in RN) and ArrayBuffer when possible.
    const res = await fetch(uri);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length < 44) return null;
    // "RIFF" .... "WAVE"
    const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (tag !== 'RIFF' || wave !== 'WAVE') return null;

    // Find fmt and data chunks
    let offset = 12;
    let audioFormat = 1;
    let numChannels = 1;
    let bitsPerSample = 16;
    let dataStart = -1;
    let dataSize = 0;
    while (offset + 8 <= bytes.length) {
      const chunkId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
      const chunkSize = bytes[offset + 4] | (bytes[offset + 5] << 8) | (bytes[offset + 6] << 16) | ((bytes[offset + 7] << 24) >>> 0);
      const chunkDataStart = offset + 8;
      if (chunkId === 'fmt ' && chunkDataStart + 16 <= bytes.length) {
        audioFormat = bytes[chunkDataStart] | (bytes[chunkDataStart + 1] << 8);
        numChannels = bytes[chunkDataStart + 2] | (bytes[chunkDataStart + 3] << 8) || 1;
        bitsPerSample = bytes[chunkDataStart + 14] | (bytes[chunkDataStart + 15] << 8) || 16;
      } else if (chunkId === 'data') {
        dataStart = chunkDataStart;
        dataSize = Math.min(chunkSize, bytes.length - chunkDataStart);
        break;
      }
      offset = chunkDataStart + chunkSize + (chunkSize % 2);
      if (chunkSize <= 0) break;
    }
    if (dataStart < 0 || dataSize <= 0) return null;
    if (audioFormat !== 1 || bitsPerSample !== 16) return null; // PCM16 only for now

    const frameCount = Math.floor(dataSize / (2 * numChannels));
    if (frameCount <= 0) return null;
    const samplesPerBucket = Math.max(1, Math.floor(frameCount / buckets));
    const peaks: number[] = new Array(buckets).fill(0);
    for (let b = 0; b < buckets; b++) {
      const start = b * samplesPerBucket;
      const end = Math.min(frameCount, start + samplesPerBucket);
      let max = 0;
      for (let i = start; i < end; i += Math.max(1, Math.floor((end - start) / 200))) { // subsample for speed
        let sum = 0;
        for (let ch = 0; ch < numChannels; ch++) {
          const idx = dataStart + (i * numChannels + ch) * 2;
          if (idx + 1 >= bytes.length) break;
          let sample = bytes[idx] | (bytes[idx + 1] << 8);
          if (sample >= 0x8000) sample = sample - 0x10000;
          sum += Math.abs(sample);
        }
        const avg = sum / numChannels / 32768;
        if (avg > max) max = avg;
      }
      peaks[b] = clamp01(max);
    }
    // normalize
    const peakMax = Math.max(0.001, ...peaks);
    return peaks.map((p) => clamp01(p / peakMax));
  } catch {
    return null;
  }
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function makeFallbackPeaks(buckets: number, seedSize: number, seedStr = ''): WaveformPeaks {
  let seed = (seedSize ^ hashString(seedStr)) >>> 0;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0xffffffff; };
  const peaks: number[] = [];
  let v = 0.3 + rand() * 0.4;
  for (let i = 0; i < buckets; i++) {
    v += (rand() - 0.5) * 0.25;
    v = Math.max(0.08, Math.min(1, v));
    const envelope = 0.7 + 0.3 * Math.sin((i / buckets) * Math.PI);
    peaks.push(clamp01(v * envelope));
  }
  // smooth
  for (let i = 1; i < peaks.length - 1; i++) peaks[i] = (peaks[i - 1] + peaks[i] * 2 + peaks[i + 1]) / 4;
  return peaks;
}
