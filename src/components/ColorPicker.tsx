import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Theme } from '../theme';

interface Props {
  visible: boolean;
  theme: Theme;
  color: string;
  opacity: number; // 0-1
  onChange: (color: string, opacity: number) => void;
  onClose: () => void;
}

type Tab = 'palette' | 'rgb' | 'hsb';

function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return { r: 0, g: 0, b: 0 };
  const v = parseInt(m[1], 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}
function rgbToHex(r: number, g: number, b: number): string {
  const to = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}
function rgbToHsv(r: number, g: number, b: number) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s: s * 100, v: max * 100 };
}
function hsvToRgb(h: number, s: number, v: number) {
  const ss = clamp(s, 0, 100) / 100;
  const vv = clamp(v, 0, 100) / 100;
  const c = vv * ss;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vv - c;
  let r1 = 0, g1 = 0, b1 = 0;
  const hh = ((h % 360) + 360) % 360;
  if (hh < 60) { r1 = c; g1 = x; }
  else if (hh < 120) { r1 = x; g1 = c; }
  else if (hh < 180) { g1 = c; b1 = x; }
  else if (hh < 240) { g1 = x; b1 = c; }
  else if (hh < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
}

const PALETTE = ['#000000','#FFFFFF','#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#007AFF','#5856D6','#AF52DE','#FF2D55','#8E8E93','#6E4B3A','#F2D6A2','#1E1E1E','#B0BEC5'];

export default function ColorPicker({ visible, theme, color, opacity, onChange, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('hsb');
  const rgb = useMemo(() => hexToRgb(color), [color]);
  const hsv = useMemo(() => rgbToHsv(rgb.r, rgb.g, rgb.b), [rgb.r, rgb.g, rgb.b]);
  const [h, setH] = useState(hsv.h);
  const [s, setS] = useState(hsv.s);
  const [v, setV] = useState(hsv.v);
  const [r, setR] = useState(rgb.r);
  const [g, setG] = useState(rgb.g);
  const [b, setB] = useState(rgb.b);
  const [hex, setHex] = useState(color.toUpperCase());

  useEffect(() => { if (!visible) return; const nrgb = hexToRgb(color); const nhsv = rgbToHsv(nrgb.r, nrgb.g, nrgb.b); setR(nrgb.r); setG(nrgb.g); setB(nrgb.b); setH(nhsv.h); setS(nhsv.s); setV(nhsv.v); setHex(color.toUpperCase()); }, [visible, color]);

  const emitHsv = (nh: number, ns: number, nv: number) => { setH(nh); setS(ns); setV(nv); const nrgb = hsvToRgb(nh, ns, nv); const nhex = rgbToHex(nrgb.r, nrgb.g, nrgb.b); setR(nrgb.r); setG(nrgb.g); setB(nrgb.b); setHex(nhex); onChange(nhex, opacity); };
  const emitRgb = (nr: number, ng: number, nb: number) => { setR(nr); setG(ng); setB(nb); const nhex = rgbToHex(nr, ng, nb); const nhsv = rgbToHsv(nr, ng, nb); setH(nhsv.h); setS(nhsv.s); setV(nhsv.v); setHex(nhex); onChange(nhex, opacity); };
  const emitHex = (value: string) => { const cleaned = value.toUpperCase().replace(/[^#0-9A-F]/g, '').slice(0, 7); setHex(cleaned); if (/^#[0-9A-F]{6}$/.test(cleaned)) { const nrgb = hexToRgb(cleaned); const nhsv = rgbToHsv(nrgb.r, nrgb.g, nrgb.b); setR(nrgb.r); setG(nrgb.g); setB(nrgb.b); setH(nhsv.h); setS(nhsv.s); setV(nhsv.v); onChange(cleaned, opacity); } };

  const preview = rgbToHex(r, g, b);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.panel, borderColor: theme.border }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Color</Text>
            <View style={[styles.preview, { backgroundColor: preview, opacity, borderColor: theme.border }]} />
            <Pressable onPress={onClose} hitSlop={8}><MaterialCommunityIcons name="close" size={20} color={theme.textDim} /></Pressable>
          </View>

          <View style={styles.tabs}>
            {(['palette','rgb','hsb'] as Tab[]).map((t) => (
              <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, { backgroundColor: tab === t ? theme.accentSoft : theme.panelAlt, borderColor: tab === t ? theme.accent : theme.border }]}>
                <Text style={{ color: tab === t ? theme.accent : theme.textDim, fontWeight: '800', fontSize: 12 }}>{t.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>

          {tab === 'palette' && (
            <View style={styles.palette}>
              {PALETTE.map((c) => (
                <Pressable key={c} onPress={() => emitHex(c)} style={[styles.swatch, { backgroundColor: c, borderColor: c.toUpperCase() === preview ? theme.accent : theme.border, borderWidth: c.toUpperCase() === preview ? 2 : StyleSheet.hairlineWidth }]} />
              ))}
            </View>
          )}

          {tab === 'hsb' && (
            <View>
              <Text style={[styles.label, { color: theme.textDim }]}>Hue {Math.round(h)}°</Text>
              <Slider minimumValue={0} maximumValue={360} value={h} onValueChange={(val) => emitHsv(val, s, v)} minimumTrackTintColor={theme.accent} maximumTrackTintColor={theme.border} thumbTintColor={theme.accent} />
              <Text style={[styles.label, { color: theme.textDim }]}>Saturation {Math.round(s)}%</Text>
              <Slider minimumValue={0} maximumValue={100} value={s} onValueChange={(val) => emitHsv(h, val, v)} minimumTrackTintColor={theme.accent} maximumTrackTintColor={theme.border} thumbTintColor={theme.accent} />
              <Text style={[styles.label, { color: theme.textDim }]}>Brightness {Math.round(v)}%</Text>
              <Slider minimumValue={0} maximumValue={100} value={v} onValueChange={(val) => emitHsv(h, s, val)} minimumTrackTintColor={theme.accent} maximumTrackTintColor={theme.border} thumbTintColor={theme.accent} />
            </View>
          )}

          {tab === 'rgb' && (
            <View>
              <Text style={[styles.label, { color: theme.textDim }]}>R {Math.round(r)}</Text>
              <Slider minimumValue={0} maximumValue={255} value={r} onValueChange={(val) => emitRgb(val, g, b)} minimumTrackTintColor="#FF3B30" maximumTrackTintColor={theme.border} thumbTintColor="#FF3B30" />
              <Text style={[styles.label, { color: theme.textDim }]}>G {Math.round(g)}</Text>
              <Slider minimumValue={0} maximumValue={255} value={g} onValueChange={(val) => emitRgb(r, val, b)} minimumTrackTintColor="#34C759" maximumTrackTintColor={theme.border} thumbTintColor="#34C759" />
              <Text style={[styles.label, { color: theme.textDim }]}>B {Math.round(b)}</Text>
              <Slider minimumValue={0} maximumValue={255} value={b} onValueChange={(val) => emitRgb(r, g, val)} minimumTrackTintColor="#007AFF" maximumTrackTintColor={theme.border} thumbTintColor="#007AFF" />
            </View>
          )}

          <Text style={[styles.label, { color: theme.textDim, marginTop: 8 }]}>Opacity {Math.round(opacity * 100)}%</Text>
          <Slider minimumValue={0.05} maximumValue={1} value={opacity} onValueChange={(val) => onChange(preview, val)} minimumTrackTintColor={theme.accent} maximumTrackTintColor={theme.border} thumbTintColor={theme.accent} />

          <Text style={[styles.label, { color: theme.textDim, marginTop: 8 }]}>Hex</Text>
          <TextInput value={hex} onChangeText={emitHex} style={[styles.hexInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.panelAlt }]} autoCapitalize="characters" maxLength={7} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 18, borderTopRightRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 14, paddingBottom: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '900', flex: 1 },
  preview: { width: 32, height: 32, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  swatch: { width: 34, height: 34, borderRadius: 8 },
  label: { fontSize: 11, fontWeight: '700', marginTop: 4, marginBottom: 2 },
  hexInput: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontWeight: '700' },
});
