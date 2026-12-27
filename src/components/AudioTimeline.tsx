import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Theme } from '../theme';
import type { AudioTrack } from '../types';

export interface AudioTimelineProps {
  theme: Theme;
  tracks: AudioTrack[];
  fps: number;
  frameCount: number;
  currentFrameIndex: number;
  pixelsPerFrame?: number;
  activeTrackId: string | null;
  onSelectTrack: (id: string) => void;
  onSeekFrame: (frame: number) => void;
  onToggleMute: (id: string) => void;
  onToggleSolo: (id: string) => void;
}

function waveformPath(peaks: number[] | undefined, w: number, h: number): string {
  const p = peaks && peaks.length > 0 ? peaks : Array.from({ length: 40 }, (_, i) => 0.2 + 0.2 * Math.sin(i / 3));
  const mid = h / 2;
  const step = w / Math.max(1, p.length);
  let d = '';
  for (let i = 0; i < p.length; i++) {
    const x = i * step;
    const amp = Math.max(1, p[i] * (h / 2 - 2));
    d += `M ${x.toFixed(1)} ${(mid - amp).toFixed(1)} L ${x.toFixed(1)} ${(mid + amp).toFixed(1)} `;
  }
  return d;
}

export default function AudioTimeline({
  theme, tracks, fps, frameCount, currentFrameIndex, pixelsPerFrame = 18, activeTrackId,
  onSelectTrack, onSeekFrame, onToggleMute, onToggleSolo,
}: PropsWithChildrenFix) {
  const width = Math.max(320, frameCount * pixelsPerFrame + 80);
  const frameMarks = useMemo(() => Array.from({ length: frameCount }, (_, i) => i), [frameCount]);

  return (
    <View style={[styles.root, { backgroundColor: theme.panelAlt, borderTopColor: theme.border }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Audio Timeline</Text>
        <Text style={[styles.sub, { color: theme.textDim }]}>{tracks.length} track{tracks.length === 1 ? '' : 's'} · {fps} FPS</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ width, paddingBottom: 8 }}>
          <View style={[styles.ruler, { borderBottomColor: theme.border }]}> 
            {frameMarks.map((i) => (
              <Pressable key={i} onPress={() => onSeekFrame(i)} style={[styles.frameTick, { width: pixelsPerFrame, borderLeftColor: i % fps === 0 ? theme.border : 'transparent' }]}> 
                {i % fps === 0 ? <Text style={[styles.frameTickText, { color: theme.textFaint }]}>{i + 1}</Text> : null}
              </Pressable>
            ))}
          </View>
          {tracks.length === 0 ? (
            <View style={styles.empty}><Text style={{ color: theme.textDim, fontSize: 12 }}>No audio tracks. Import audio or record voiceover.</Text></View>
          ) : tracks.map((t) => {
            const active = t.id === activeTrackId;
            const startX = 80 + Math.max(0, t.startFrame) * pixelsPerFrame;
            const endFrame = Math.max(t.startFrame + 1, t.endFrame || (t.startFrame + Math.ceil((t.durationMs || 1000) / (1000 / fps))));
            const trackW = Math.max(24, (endFrame - t.startFrame) * pixelsPerFrame);
            const color = t.type === 'voice' ? '#4DA3FF' : t.type === 'bgm' ? '#7BC8A4' : '#F6A04D';
            return (
              <Pressable key={t.id} onPress={() => onSelectTrack(t.id)} style={[styles.trackRow, { borderBottomColor: theme.border, backgroundColor: active ? 'rgba(255,255,255,0.03)' : 'transparent' }]}> 
                <View style={styles.trackMeta}>
                  <Text style={[styles.trackName, { color: theme.text }]} numberOfLines={1}>{t.name}</Text>
                  <View style={styles.trackBtns}>
                    <Pressable onPress={() => onToggleMute(t.id)} hitSlop={6}><MaterialCommunityIcons name={t.muted ? 'volume-off' : 'volume-high'} size={14} color={t.muted ? theme.textFaint : theme.textDim} /></Pressable>
                    <Pressable onPress={() => onToggleSolo(t.id)} hitSlop={6}><MaterialCommunityIcons name="alpha-s-circle-outline" size={14} color={(t as any).solo ? theme.accent : theme.textFaint} /></Pressable>
                  </View>
                </View>
                <View style={styles.trackLane}>
                  <View style={[styles.clip, { left: startX, width: trackW, borderColor: color, backgroundColor: color + '22' }]}> 
                    <Svg width={trackW} height={34}>
                      <Rect x={0} y={0} width={trackW} height={34} fill="transparent" />
                      <Path d={waveformPath(t.waveform, trackW, 34)} stroke={color} strokeWidth={1} fill="none" />
                    </Svg>
                  </View>
                </View>
              </Pressable>
            );
          })}
          <View style={[styles.playhead, { left: 80 + currentFrameIndex * pixelsPerFrame, backgroundColor: theme.accent }]} pointerEvents="none" />
        </View>
      </ScrollView>
    </View>
  );
}

// TSX helper for prop typing without importing React types awkwardly
type PropsWithChildrenFix = AudioTimelineProps;

const styles = StyleSheet.create({
  root: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, marginBottom: 6 },
  title: { fontSize: 12, fontWeight: '900' },
  sub: { fontSize: 10, fontWeight: '600' },
  ruler: { flexDirection: 'row', marginLeft: 80, height: 20, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'flex-end' },
  frameTick: { height: 20, borderLeftWidth: 1, justifyContent: 'flex-end' },
  frameTickText: { fontSize: 8, marginLeft: 2, marginBottom: 2 },
  empty: { paddingHorizontal: 90, paddingVertical: 14 },
  trackRow: { flexDirection: 'row', minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  trackMeta: { width: 80, paddingHorizontal: 8, paddingVertical: 6, gap: 4 },
  trackName: { fontSize: 10, fontWeight: '700' },
  trackBtns: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  trackLane: { flex: 1, height: 44, position: 'relative' },
  clip: { position: 'absolute', top: 5, height: 34, borderRadius: 6, borderWidth: 1, overflow: 'hidden' },
  playhead: { position: 'absolute', top: 0, bottom: 0, width: 2, opacity: 0.9 },
});
