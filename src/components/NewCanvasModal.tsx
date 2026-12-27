import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Theme } from '../theme';
import type { CanvasPreset, FPS, PresetCategory } from '../types';
import { CANVAS_MAX_SIZE, CANVAS_MIN_SIZE, FPS_OPTIONS } from '../types';
import { DEFAULT_PRESET_BY_CATEGORY, PRESET_CATEGORY_LABELS, getPresetById, presetsForCategory } from '../utils/presets';

export interface NewCanvasResult {
  name: string;
  width: number;
  height: number;
  fps: FPS;
  presetType: PresetCategory;
  dpi?: number;
}

interface Props {
  visible: boolean;
  theme: Theme;
  defaultFps: FPS;
  creating: boolean;
  onClose: () => void;
  onCreate: (result: NewCanvasResult) => void;
  onToast: (message: string) => void;
}

const CATEGORIES: PresetCategory[] = ['illustration', 'printing', 'animation', 'brushPattern'];

export default function NewCanvasModal({ visible, theme, defaultFps, creating, onClose, onCreate, onToast }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PresetCategory>('animation');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEFAULT_PRESET_BY_CATEGORY.animation);
  const [customW, setCustomW] = useState('1000');
  const [customH, setCustomH] = useState('1000');
  const [fps, setFps] = useState<FPS>(defaultFps === 24 ? 24 : 12);

  const selectedPreset: CanvasPreset | undefined = useMemo(() => getPresetById(selectedPresetId) ?? presetsForCategory(category)[0], [selectedPresetId, category]);
  const isCustom = !!selectedPreset && (selectedPreset.editable === true || selectedPreset.id.endsWith('_custom') || selectedPreset.id.endsWith('-custom') || selectedPreset.label.toLowerCase().includes('custom'));
  const isAnimation = selectedPreset?.category === 'animation';

  const selectCategory = (cat: PresetCategory) => {
    setCategory(cat);
    const preset = getPresetById(DEFAULT_PRESET_BY_CATEGORY[cat]) ?? presetsForCategory(cat)[0];
    if (preset) { setSelectedPresetId(preset.id); setCustomW(String(preset.width)); setCustomH(String(preset.height)); }
  };

  const selectPreset = (p: CanvasPreset) => { setSelectedPresetId(p.id); setCustomW(String(p.width)); setCustomH(String(p.height)); };

  const submit = () => {
    if (!selectedPreset) return;
    let width = selectedPreset.width;
    let height = selectedPreset.height;
    if (isCustom) {
      const w = Number(customW.trim());
      const h = Number(customH.trim());
      const valid = Number.isInteger(w) && Number.isInteger(h) && w >= CANVAS_MIN_SIZE && w <= CANVAS_MAX_SIZE && h >= CANVAS_MIN_SIZE && h <= CANVAS_MAX_SIZE;
      if (!valid) { onToast(`Width aur height ${CANVAS_MIN_SIZE}–${CANVAS_MAX_SIZE} ke beech poore number hone chahiye.`); return; }
      width = w; height = h;
    }
    onCreate({ name: name.trim() || 'Untitled Project', width, height, fps, presetType: selectedPreset.category, dpi: selectedPreset.dpi });
  };

  const summaryW = isCustom ? (Number(customW) || 0) : (selectedPreset?.width ?? 0);
  const summaryH = isCustom ? (Number(customH) || 0) : (selectedPreset?.height ?? 0);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.card, { backgroundColor: theme.panel, borderColor: theme.border }]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <MaterialCommunityIcons name="plus-circle-outline" size={20} color={theme.accent} />
              <Text style={[styles.title, { color: theme.text }]}>New Canvas</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} disabled={creating}><MaterialCommunityIcons name="close" size={22} color={theme.textDim} /></Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={[styles.label, { color: theme.textDim }]}>Project name</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Untitled Project" placeholderTextColor={theme.textFaint}
              style={[styles.input, { backgroundColor: theme.panelAlt, borderColor: theme.border, color: theme.text }]} maxLength={48} returnKeyType="done" editable={!creating} />

            <Text style={[styles.label, { color: theme.textDim, marginTop: 14 }]}>Preset type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable key={cat} onPress={() => selectCategory(cat)} disabled={creating}
                    style={[styles.chip, { backgroundColor: active ? theme.accentSoft : theme.panelAlt, borderColor: active ? theme.accent : theme.border }]}>
                    <Text style={[styles.chipText, { color: active ? theme.accent : theme.text }]}>{PRESET_CATEGORY_LABELS[cat]}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.label, { color: theme.textDim, marginTop: 14 }]}>{PRESET_CATEGORY_LABELS[category]} presets</Text>
            <View style={styles.grid}>
              {presetsForCategory(category).map((p) => {
                const active = selectedPresetId === p.id;
                return (
                  <Pressable key={p.id} onPress={() => selectPreset(p)} disabled={creating}
                    style={[styles.preset, { backgroundColor: active ? theme.accentSoft : theme.panelAlt, borderColor: active ? theme.accent : theme.border }]}>
                    <Text style={[styles.presetLabel, { color: active ? theme.accent : theme.text }]} numberOfLines={1}>{p.label}</Text>
                    <Text style={[styles.presetNote, { color: theme.textDim }]} numberOfLines={1}>{p.note ?? `${p.width}x${p.height}`}</Text>
                  </Pressable>
                );
              })}
            </View>

            {isCustom && (
              <View style={styles.customRow}>
                <View style={styles.customField}>
                  <Text style={[styles.customLabel, { color: theme.textDim }]}>Width (px)</Text>
                  <TextInput value={customW} onChangeText={setCustomW} keyboardType="number-pad" maxLength={4} editable={!creating}
                    style={[styles.input, styles.inputSmall, { backgroundColor: theme.panelAlt, borderColor: theme.border, color: theme.text }]} placeholder="1280" placeholderTextColor={theme.textFaint} />
                </View>
                <MaterialCommunityIcons name="close" size={16} color={theme.textFaint} style={{ marginTop: 18 }} />
                <View style={styles.customField}>
                  <Text style={[styles.customLabel, { color: theme.textDim }]}>Height (px)</Text>
                  <TextInput value={customH} onChangeText={setCustomH} keyboardType="number-pad" maxLength={4} editable={!creating}
                    style={[styles.input, styles.inputSmall, { backgroundColor: theme.panelAlt, borderColor: theme.border, color: theme.text }]} placeholder="720" placeholderTextColor={theme.textFaint} />
                </View>
              </View>
            )}

            <Text style={[styles.label, { color: theme.textDim, marginTop: 14 }]}>Frame rate (FPS)</Text>
            <View style={styles.fpsRow}>
              {FPS_OPTIONS.map((f) => {
                const active = fps === f;
                return (
                  <Pressable key={f} onPress={() => setFps(f)} disabled={creating}
                    style={[styles.fpsChip, { backgroundColor: active ? theme.accentSoft : theme.panelAlt, borderColor: active ? theme.accent : theme.border }]}>
                    <Text style={[styles.fpsValue, { color: active ? theme.accent : theme.text }]}>{f}</Text>
                    <Text style={[styles.fpsUnit, { color: active ? theme.accent : theme.textDim }]}>FPS</Text>
                  </Pressable>
                );
              })}
              {isAnimation && <Text style={[styles.fpsHint, { color: theme.textFaint }]}>Animation preset: timeline + onion skin enabled</Text>}
            </View>

            <View style={[styles.summary, { backgroundColor: theme.panelAlt, borderColor: theme.border }]}>
              <MaterialCommunityIcons name="information-outline" size={16} color={theme.accent} />
              <Text style={[styles.summaryText, { color: theme.textDim }]}>{summaryW}×{summaryH}px · {fps} FPS · {selectedPreset ? PRESET_CATEGORY_LABELS[selectedPreset.category] : ''}{selectedPreset?.dpi ? ` · ${selectedPreset.dpi}dpi` : ''} · Frame 1 + 1 layer</Text>
            </View>

            <View style={styles.actions}>
              <View style={{ flexDirection: 'row', gap: 4, flex: 1 }}>
                <Pressable onPress={() => onToast('Folder create Phase 2 me aayega.')} disabled={creating} style={styles.ghostBtn}><Text style={[styles.ghostText, { color: theme.textDim }]}>New Folder</Text></Pressable>
                <Pressable onPress={() => onToast('Import Picture Phase 2 me aayega.')} disabled={creating} style={styles.ghostBtn}><Text style={[styles.ghostText, { color: theme.textDim }]}>Import Picture</Text></Pressable>
              </View>
              <Pressable onPress={submit} disabled={creating} style={[styles.primaryBtn, { backgroundColor: theme.accent, opacity: creating ? 0.7 : 1 }]}>
                {creating ? <ActivityIndicator color={theme.onAccent} size="small" /> : <MaterialCommunityIcons name="check" size={18} color={theme.onAccent} />}
                <Text style={[styles.primaryText, { color: theme.onAccent }]}>{creating ? 'Ban raha hai…' : 'Create'}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 16, maxHeight: '92%' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 18, fontWeight: '900' },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  inputSmall: { textAlign: 'center' },
  row: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontSize: 12, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { width: '48%', borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10 },
  presetLabel: { fontSize: 12, fontWeight: '800' },
  presetNote: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  customField: { flex: 1 },
  customLabel: { fontSize: 11, fontWeight: '700', marginBottom: 6 },
  fpsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  fpsChip: { flexDirection: 'row', alignItems: 'baseline', gap: 4, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  fpsValue: { fontSize: 16, fontWeight: '900' },
  fpsUnit: { fontSize: 11, fontWeight: '700' },
  fpsHint: { fontSize: 11, fontWeight: '600', flex: 1 },
  summary: { marginTop: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 10 },
  summaryText: { flex: 1, fontSize: 11, fontWeight: '600', lineHeight: 16 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 8 },
  ghostBtn: { paddingHorizontal: 8, paddingVertical: 10 },
  ghostText: { fontSize: 12, fontWeight: '700' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  primaryText: { fontSize: 14, fontWeight: '900' },
});
