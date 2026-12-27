import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { RootStackScreenProps } from '../navigation/types';
import { useEditorStore } from '../store/useEditorStore';
import { getTheme, type Theme } from '../theme';
import type { ThemeMode } from '../types';

/**
 * Settings — Phase 1 scaffold.
 *
 * Only the app theme toggle is live right now (it already persists through the
 * settings slice in MMKV). Default FPS, brush size, onion-skin count and the
 * auto-save interval controls arrive with the editor phases.
 */

type Props = RootStackScreenProps<'Settings'>;

const THEME_OPTIONS: { mode: ThemeMode; label: string; hint: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] }[] = [
  { mode: 'dark', label: 'Dark', hint: 'OpenToonz jaisa studio look', icon: 'weather-night' },
  { mode: 'light', label: 'Light', hint: 'Din ki roshni ke liye', icon: 'white-balance-sunny' },
];

function InfoRow({ icon, label, value, theme }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; label: string; value: string; theme: Theme }) {
  return (
    <View style={[styles.infoRow, { borderBottomColor: theme.border }]}>
      <MaterialCommunityIcons name={icon} size={18} color={theme.accent} />
      <Text style={[styles.infoLabel, { color: theme.text }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: theme.textDim }]}>{value}</Text>
    </View>
  );
}

export default function SettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const themeMode = useEditorStore((s) => s.settings.theme);
  const setSettings = useEditorStore((s) => s.setSettings);
  const settings = useEditorStore((s) => s.settings);
  const theme = useMemo(() => getTheme(themeMode), [themeMode]);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: theme.border }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Wapas jayein"
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: theme.panel, borderColor: theme.border, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color={theme.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: theme.text }]}>Settings</Text>
          <Text style={[styles.subtitle, { color: theme.textDim }]}>App preferences · Phase 1</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
        <Text style={[styles.sectionLabel, { color: theme.textDim }]}>THEME</Text>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((option) => {
            const active = themeMode === option.mode;
            return (
              <Pressable
                key={option.mode}
                onPress={() => setSettings({ theme: option.mode })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${option.label} theme`}
                style={({ pressed }) => [
                  styles.themeCard,
                  {
                    backgroundColor: active ? theme.accentSoft : theme.panel,
                    borderColor: active ? theme.accent : theme.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <View style={styles.themeCardTop}>
                  <View
                    style={[
                      styles.themeSwatch,
                      { backgroundColor: option.mode === 'dark' ? '#1E1E1E' : '#F4F4F4', borderColor: theme.border },
                    ]}
                  >
                    <View style={[styles.themeSwatchAccent, { backgroundColor: theme.accent }]} />
                  </View>
                  {active ? (
                    <MaterialCommunityIcons name="check-circle" size={20} color={theme.accent} />
                  ) : (
                    <MaterialCommunityIcons name="circle-outline" size={20} color={theme.textFaint} />
                  )}
                </View>
                <View style={styles.themeNameRow}>
                  <MaterialCommunityIcons name={option.icon} size={15} color={active ? theme.accent : theme.textDim} />
                  <Text style={[styles.themeName, { color: active ? theme.accent : theme.text }]}>{option.label}</Text>
                </View>
                <Text style={[styles.themeHint, { color: theme.textDim }]}>{option.hint}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionLabel, { color: theme.textDim }]}>ABHI KI SETTINGS (MMKV)</Text>
        <View style={[styles.infoCard, { backgroundColor: theme.panel, borderColor: theme.border }]}>
          <InfoRow icon="filmstrip" label="Default FPS" value={`${settings.defaultFps} FPS`} theme={theme} />
          <InfoRow icon="brush" label="Brush size" value={`${settings.brushSize} px`} theme={theme} />
          <InfoRow icon="layers-triple-outline" label="Onion skin" value={`${settings.onionPrev} prev · ${settings.onionNext} next`} theme={theme} />
          <InfoRow icon="content-save-outline" label="Auto-save" value={`${settings.autoSaveIntervalSec} sec`} theme={theme} />
        </View>

        <View style={[styles.note, { backgroundColor: theme.panel, borderColor: theme.border }]}>
          <MaterialCommunityIcons name="information-outline" size={18} color={theme.accent} />
          <Text style={[styles.noteText, { color: theme.textDim }]}>
            Theme yahan se turant switch hota hai aur MMKV me save rehta hai. Baaki settings ke controls
            editor phases (Phase 2–4) ke saath editable honge.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 19,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 6,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 10,
    marginLeft: 2,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  themeCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  themeSwatch: {
    width: 64,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'flex-end',
    padding: 6,
  },
  themeSwatchAccent: {
    width: 26,
    height: 6,
    borderRadius: 3,
  },
  themeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  themeName: {
    fontSize: 15,
    fontWeight: '800',
  },
  themeHint: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  note: {
    flexDirection: 'row',
    gap: 9,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    marginTop: 6,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
  },
});
