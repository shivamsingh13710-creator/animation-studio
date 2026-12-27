import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Theme } from '../theme';
import type { AudioTrack } from '../types';

export interface AudioTrackPanelProps {
  visible: boolean;
  onClose: () => void;
  theme: Theme;
  tracks: AudioTrack[];
  activeTrackId: string | null;
  onSelect: (id: string) => void;
  onImport: () => void;
  onRecord: () => void;
  onDelete: (id: string) => void;
  onToggleMute: (id: string) => void;
  onToggleSolo: (id: string) => void;
  onVolume: (id: string, delta: number) => void;
  onNudge: (id: string, deltaFrames: number) => void;
}

const typeIcon: Record<AudioTrack['type'], React.ComponentProps<typeof MaterialCommunityIcons>['name']> = {
  voice: 'microphone',
  bgm: 'music-note',
  sfx: 'waveform',
};

export default function AudioTrackPanel({
  visible, onClose, theme, tracks, activeTrackId, onSelect, onImport, onRecord, onDelete, onToggleMute, onToggleSolo, onVolume, onNudge,
}: AudioTrackPanelProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.panel, borderColor: theme.border }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Audio Tracks</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={onRecord} style={[styles.action, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}><MaterialCommunityIcons name="microphone" size={16} color={theme.accent} /><Text style={[styles.actionText, { color: theme.accent }]}>Record</Text></Pressable>
              <Pressable onPress={onImport} style={[styles.action, { backgroundColor: theme.panelAlt, borderColor: theme.border }]}><MaterialCommunityIcons name="plus" size={16} color={theme.text} /><Text style={[styles.actionText, { color: theme.text }]}>Import</Text></Pressable>
            </View>
          </View>

          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ paddingBottom: 10 }}>
            {tracks.length === 0 ? (
              <Text style={{ color: theme.textDim, paddingVertical: 18, textAlign: 'center' }}>No audio tracks yet. Import MP3/WAV/M4A or record voiceover.</Text>
            ) : tracks.map((t) => {
              const active = t.id === activeTrackId;
              return (
                <Pressable key={t.id} onPress={() => onSelect(t.id)} style={[styles.row, { backgroundColor: active ? theme.accentSoft : theme.panelAlt, borderColor: active ? theme.accent : theme.border }]}>
                  <View style={styles.rowTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <MaterialCommunityIcons name={typeIcon[t.type]} size={16} color={theme.text} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>{t.name}</Text>
                        <Text style={[styles.meta, { color: theme.textDim }]} numberOfLines={1}>{t.type} · start F{t.startFrame + 1} · vol {Math.round(t.volume * 100)}%</Text>
                      </View>
                    </View>
                    <Pressable onPress={() => onDelete(t.id)} hitSlop={6}><MaterialCommunityIcons name="trash-can-outline" size={18} color={theme.danger} /></Pressable>
                  </View>
                  <View style={styles.controls}>
                    <MiniBtn label={t.muted ? 'Unmute' : 'Mute'} icon={t.muted ? 'volume-off' : 'volume-high'} onPress={() => onToggleMute(t.id)} theme={theme} />
                    <MiniBtn label={(t as any).solo ? 'Solo on' : 'Solo'} icon="alpha-s-circle-outline" onPress={() => onToggleSolo(t.id)} theme={theme} active={!!(t as any).solo} />
                    <MiniBtn label="Vol-" icon="minus" onPress={() => onVolume(t.id, -0.1)} theme={theme} />
                    <MiniBtn label="Vol+" icon="plus" onPress={() => onVolume(t.id, 0.1)} theme={theme} />
                    <MiniBtn label="<" icon="arrow-left" onPress={() => onNudge(t.id, -1)} theme={theme} />
                    <MiniBtn label=">" icon="arrow-right" onPress={() => onNudge(t.id, 1)} theme={theme} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function MiniBtn({ label, icon, onPress, theme, active }: { label: string; icon: any; onPress: () => void; theme: Theme; active?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.miniBtn, { backgroundColor: active ? theme.accentSoft : theme.panel, borderColor: active ? theme.accent : theme.border }]}>
      <MaterialCommunityIcons name={icon} size={13} color={active ? theme.accent : theme.textDim} />
      <Text style={{ color: active ? theme.accent : theme.textDim, fontSize: 10, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 18, borderTopRightRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingBottom: 18 },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: '#777', marginTop: 8, marginBottom: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '900' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  actionText: { fontSize: 12, fontWeight: '800' },
  row: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 10, marginBottom: 8, gap: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 13, fontWeight: '800' },
  meta: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
});
