import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export type Layer = { id: string; name: string; visible: boolean; locked: boolean; opacity: number };

type Props = {
  visible: boolean;
  onClose: () => void;
  layers: Layer[]; // bottom-to-top order
  activeLayerId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
  onMove: (id: string, dir: 'up' | 'down') => void;
  onChangeOpacity: (id: string, opacity: number) => void;
};

export default function LayerPanel({
  visible, onClose, layers, activeLayerId, onSelect, onAdd, onDelete, onToggleVisible, onToggleLock, onMove, onChangeOpacity,
}: Props) {
  const rows = layers.map((l, i) => ({ l, i })).reverse(); // show top layer first

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Layers</Text>
            <Pressable style={styles.addBtn} onPress={onAdd}>
              <MaterialCommunityIcons name="plus" size={16} color="#fff" />
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ paddingBottom: 8 }}>
            {rows.map(({ l, i }) => {
              const active = l.id === activeLayerId;
              return (
                <Pressable key={l.id} onPress={() => onSelect(l.id)} style={[styles.row, active && styles.rowActive]}>
                  <View style={styles.rowTop}>
                    <Text style={[styles.name, active && styles.nameActive]} numberOfLines={1}>{l.name}</Text>
                    <Text style={styles.opacityText}>{Math.round(l.opacity * 100)}%</Text>
                  </View>

                  <View style={styles.rowActions}>
                    <IconBtn name={l.visible ? 'eye-outline' : 'eye-off-outline'} onPress={() => onToggleVisible(l.id)} />
                    <IconBtn name={l.locked ? 'lock-outline' : 'lock-open-variant-outline'} onPress={() => onToggleLock(l.id)} />
                    <IconBtn name="minus" onPress={() => onChangeOpacity(l.id, Math.max(0.1, +(l.opacity - 0.1).toFixed(2)))} />
                    <IconBtn name="plus" onPress={() => onChangeOpacity(l.id, Math.min(1, +(l.opacity + 0.1).toFixed(2)))} />
                    <IconBtn name="arrow-up" onPress={() => onMove(l.id, 'up')} disabled={i === layers.length - 1} />
                    <IconBtn name="arrow-down" onPress={() => onMove(l.id, 'down')} disabled={i === 0} />
                    <IconBtn name="trash-can-outline" onPress={() => onDelete(l.id)} danger disabled={layers.length <= 1} />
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

function IconBtn({ name, onPress, danger, disabled }: { name: React.ComponentProps<typeof MaterialCommunityIcons>['name']; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }, disabled && { opacity: 0.35 }]}>
      <MaterialCommunityIcons name={name} size={16} color={danger ? '#FF6B6B' : '#ddd'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#2B2B2B', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 14, paddingBottom: 20, borderTopWidth: 1, borderColor: '#555' },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: '#777', marginTop: 8, marginBottom: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { color: '#fff', fontSize: 18, fontWeight: '800' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#4DA3FF', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  addText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  row: { backgroundColor: '#363636', borderRadius: 10, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#444' },
  rowActive: { borderColor: '#4DA3FF', backgroundColor: '#344A63' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  name: { color: '#eee', fontSize: 14, fontWeight: '700', flex: 1 },
  nameActive: { color: '#fff' },
  opacityText: { color: '#bbb', fontSize: 12, fontWeight: '700' },
  rowActions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  iconBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#444', alignItems: 'center', justifyContent: 'center' },
});
