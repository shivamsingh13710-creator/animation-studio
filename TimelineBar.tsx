import React, { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export type Pt = { x: number; y: number };
export type Stroke = { points: Pt[]; color: string; size: number; opacity: number; erase: boolean };
export type Frame = { id: string; strokes: Stroke[] };

type Props = {
  frames: Frame[];
  currentFrameIndex: number;
  onSelect: (index: number) => void;
  onAdd: () => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  fps: 12 | 24;
  onFpsChange: (fps: 12 | 24) => void;
  onionOn: boolean;
  onToggleOnion: () => void;
};

const ACCENT = '#4DA3FF';

export default function TimelineBar({
  frames, currentFrameIndex, onSelect, onAdd, onDuplicate, onDelete,
  isPlaying, onTogglePlay, fps, onFpsChange, onionOn, onToggleOnion,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);

  const onLongPressFrame = (index: number) => {
    const actions = [
      { text: 'Duplicate', onPress: () => onDuplicate(index) },
      ...(frames.length > 1 ? [{ text: 'Delete', style: 'destructive' as const, onPress: () => onDelete(index) }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ];
    Alert.alert(`Frame ${index + 1}`, 'Choose an action', actions);
  };

  return (
    <View style={styles.wrap}>
      <Pressable style={styles.collapseHandle} onPress={() => setCollapsed((v) => !v)}>
        <MaterialCommunityIcons name={collapsed ? 'chevron-up' : 'chevron-down'} size={18} color="#ccc" />
        <Text style={styles.collapseText}>{collapsed ? 'Show Timeline' : 'Timeline'}</Text>
      </Pressable>

      {!collapsed && (
        <View style={styles.body}>
          <View style={styles.row}>
            <FlatList
              horizontal
              data={frames}
              keyExtractor={(f) => f.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.list}
              renderItem={({ item, index }) => {
                const active = index === currentFrameIndex;
                return (
                  <Pressable
                    onPress={() => onSelect(index)}
                    onLongPress={() => onLongPressFrame(index)}
                    style={[styles.thumb, active && styles.thumbActive]}
                  >
                    <View style={styles.thumbInner}>
                      <Text style={styles.thumbNum}>{index + 1}</Text>
                    </View>
                    <Text style={[styles.thumbLabel, active && styles.thumbLabelActive]}>F{index + 1}</Text>
                  </Pressable>
                );
              }}
            />
            <Pressable style={styles.addBtn} onPress={onAdd}>
              <MaterialCommunityIcons name="plus" size={22} color="#fff" />
            </Pressable>
          </View>

          <View style={styles.controls}>
            <Pressable style={styles.playBtn} onPress={onTogglePlay}>
              <MaterialCommunityIcons name={isPlaying ? 'pause' : 'play'} size={20} color="#fff" />
              <Text style={styles.playText}>{isPlaying ? 'Pause' : 'Play'}</Text>
            </Pressable>

            <Text style={styles.ctrlLabel}>FPS</Text>
            <Pressable style={[styles.fpsChip, fps === 12 && styles.fpsChipActive]} onPress={() => onFpsChange(12)}>
              <Text style={[styles.fpsText, fps === 12 && styles.fpsTextActive]}>12</Text>
            </Pressable>
            <Pressable style={[styles.fpsChip, fps === 24 && styles.fpsChipActive]} onPress={() => onFpsChange(24)}>
              <Text style={[styles.fpsText, fps === 24 && styles.fpsTextActive]}>24</Text>
            </Pressable>

            <View style={{ flex: 1 }} />
            <Pressable style={[styles.onionBtn, onionOn && styles.onionBtnActive]} onPress={onToggleOnion}>
              <MaterialCommunityIcons name="circle-multiple-outline" size={16} color={onionOn ? '#FF6B6B' : '#bbb'} />
              <Text style={[styles.onionText, onionOn && styles.onionTextActive]}>Onion</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: '#252525', borderTopWidth: 1, borderTopColor: '#444' },
  collapseHandle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 4, gap: 4 },
  collapseText: { color: '#ccc', fontSize: 11, fontWeight: '600' },
  body: { paddingHorizontal: 10, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  list: { paddingVertical: 6, gap: 8, paddingRight: 8 },
  thumb: { width: 52, alignItems: 'center' },
  thumbActive: {},
  thumbInner: { width: 48, height: 58, borderRadius: 6, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#666', alignItems: 'center', justifyContent: 'center' },
  thumbNum: { color: '#555', fontWeight: '800', fontSize: 14 },
  thumbLabel: { color: '#aaa', fontSize: 10, marginTop: 4, fontWeight: '600' },
  thumbLabelActive: { color: ACCENT },
  addBtn: { width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: '#666', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  controls: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 8 },
  playBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ACCENT, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  playText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  ctrlLabel: { color: '#bbb', fontSize: 12, marginLeft: 6, fontWeight: '600' },
  fpsChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#666' },
  fpsChipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  fpsText: { color: '#ddd', fontSize: 12, fontWeight: '700' },
  fpsTextActive: { color: '#fff' },
  onionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#666' },
  onionBtnActive: { borderColor: '#FF6B6B', backgroundColor: 'rgba(255,107,107,0.12)' },
  onionText: { color: '#bbb', fontSize: 12, fontWeight: '700' },
  onionTextActive: { color: '#FF6B6B' },
});
