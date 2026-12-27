import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import type { Theme } from '../theme';
import type { StrokeTool } from '../types';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface ToolbarProps {
  theme: Theme;
  activeTool: StrokeTool;
  onToolChange: (tool: StrokeTool) => void;
  activeColor: string;
  onColorChange: (color: string) => void;
  brushSize: number;
  onBrushSizeChange: (size: number) => void;
  opacity: number;
  onOpacityChange: (opacity: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onionSkinEnabled: boolean;
  onToggleOnion: () => void;
}

const TOOL_ITEMS: { tool: StrokeTool; icon: IconName; label: string }[] = [
  { tool: 'brush', icon: 'brush', label: 'Brush' },
  { tool: 'eraser', icon: 'eraser', label: 'Eraser' },
  { tool: 'line', icon: 'vector-line', label: 'Line' },
  { tool: 'rect', icon: 'rectangle-outline', label: 'Rect' },
  { tool: 'circle', icon: 'circle-outline', label: 'Circle' },
];

const COLOR_SWATCHES = [
  '#000000',
  '#FFFFFF',
  '#FF3B30',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#00C7BE',
  '#007AFF',
  '#5856D6',
  '#AF52DE',
  '#FF2D55',
  '#8E8E93',
];

function isHexColor(v: string): boolean {
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(v.trim());
}

function ToolButton({
  icon,
  label,
  active,
  onPress,
  theme,
  disabled,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress: () => void;
  theme: Theme;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      style={({ pressed }) => [
        styles.toolBtn,
        {
          backgroundColor: active ? theme.accent : theme.panelAlt,
          borderColor: active ? theme.accent : theme.border,
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={active ? theme.onAccent : theme.text} />
    </Pressable>
  );
}

export default function Toolbar({
  theme,
  activeTool,
  onToolChange,
  activeColor,
  onColorChange,
  brushSize,
  onBrushSizeChange,
  opacity,
  onOpacityChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onionSkinEnabled,
  onToggleOnion,
}: ToolbarProps) {
  const [showColorInput, setShowColorInput] = useState(false);
  const [hexDraft, setHexDraft] = useState(activeColor);

  // keep draft in sync when color picked from swatch
  const onSwatchPress = (c: string) => {
    onColorChange(c);
    setHexDraft(c);
  };

  const applyHex = () => {
    const v = hexDraft.trim();
    if (isHexColor(v)) {
      onColorChange(v.length === 4 ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toUpperCase() : v.toUpperCase());
    }
  };

  const sizeLabel = useMemo(() => `${Math.round(brushSize)} px`, [brushSize]);
  const opacityLabel = useMemo(() => `${Math.round(opacity * 100)}%`, [opacity]);

  return (
    <View style={[styles.root, { backgroundColor: theme.panel, borderTopColor: theme.border }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowScroll}>
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.textDim }]}>TOOLS</Text>
          <View style={styles.toolRow}>
            {TOOL_ITEMS.map((t) => (
              <ToolButton
                key={t.tool}
                icon={t.icon}
                label={t.label}
                active={activeTool === t.tool}
                onPress={() => onToolChange(t.tool)}
                theme={theme}
              />
            ))}
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.textDim }]}>COLOR</Text>
          <View style={styles.colorRow}>
            {COLOR_SWATCHES.map((c) => {
              const active = c.toLowerCase() === activeColor.toLowerCase();
              return (
                <Pressable
                  key={c}
                  onPress={() => onSwatchPress(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`Color ${c}`}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: c,
                      borderColor: active ? theme.accent : theme.border,
                      borderWidth: active ? 2 : StyleSheet.hairlineWidth,
                    },
                  ]}
                />
              );
            })}
            <Pressable
              onPress={() => setShowColorInput((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel="Custom color"
              style={[styles.swatch, styles.hexToggle, { borderColor: theme.border, backgroundColor: theme.panelAlt }]}
            >
              <MaterialCommunityIcons name="pound" size={14} color={theme.textDim} />
            </Pressable>
          </View>
          {showColorInput ? (
            <View style={styles.hexRow}>
              <View style={[styles.hexInputWrap, { borderColor: theme.border, backgroundColor: theme.panelAlt }]}>
                <Text style={[styles.hexPrefix, { color: theme.textDim }]}>#</Text>
                <TextInput
                  value={hexDraft.replace(/^#/, '')}
                  onChangeText={(t) => setHexDraft(`#${t.replace(/[^0-9a-fA-F]/g, '').slice(0, 6)}`)}
                  placeholder="RRGGBB"
                  placeholderTextColor={theme.textFaint}
                  style={[styles.hexInput, { color: theme.text }]}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={6}
                />
              </View>
              <Pressable
                onPress={applyHex}
                style={({ pressed }) => [styles.applyBtn, { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 }]}
                accessibilityRole="button"
                accessibilityLabel="Apply color"
              >
                <Text style={[styles.applyBtnText, { color: theme.onAccent }]}>OK</Text>
              </Pressable>
              <View style={[styles.colorPreview, { backgroundColor: isHexColor(hexDraft) ? hexDraft : activeColor, borderColor: theme.border }]} />
            </View>
          ) : null}
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={[styles.section, styles.sliderSection]}>
          <View style={styles.sliderHeader}>
            <Text style={[styles.sectionLabel, { color: theme.textDim }]}>SIZE</Text>
            <Text style={[styles.valueLabel, { color: theme.text }]}>{sizeLabel}</Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={1}
            maximumValue={40}
            step={1}
            value={brushSize}
            onValueChange={onBrushSizeChange}
            minimumTrackTintColor={theme.accent}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.accent}
          />
          <View style={styles.sliderHeader}>
            <Text style={[styles.sectionLabel, { color: theme.textDim }]}>OPACITY</Text>
            <Text style={[styles.valueLabel, { color: theme.text }]}>{opacityLabel}</Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={0.05}
            maximumValue={1}
            step={0.05}
            value={opacity}
            onValueChange={onOpacityChange}
            minimumTrackTintColor={theme.accent}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.accent}
          />
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.textDim }]}>ACTIONS</Text>
          <View style={styles.toolRow}>
            <ToolButton icon="undo" label="Undo" active={false} onPress={onUndo} theme={theme} disabled={!canUndo} />
            <ToolButton icon="redo" label="Redo" active={false} onPress={onRedo} theme={theme} disabled={!canRedo} />
            <ToolButton
              icon={onionSkinEnabled ? 'layers-outline' : 'layers-off-outline'}
              label="Onion skin"
              active={onionSkinEnabled}
              onPress={onToggleOnion}
              theme={theme}
            />
          </View>
          <Text style={[styles.hint, { color: theme.textFaint }]}>
            1 finger draw · 2 fingers pan/zoom
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  rowScroll: {
    paddingHorizontal: 10,
    gap: 10,
    alignItems: 'flex-start',
  },
  section: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  toolRow: {
    flexDirection: 'row',
    gap: 6,
  },
  toolBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 2,
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    width: 168,
  },
  swatch: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  hexToggle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  hexInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 32,
    width: 96,
  },
  hexPrefix: {
    fontSize: 12,
    fontWeight: '700',
  },
  hexInput: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    paddingVertical: 0,
  },
  applyBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  colorPreview: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sliderSection: {
    width: 170,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  valueLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  slider: {
    width: 170,
    height: 28,
  },
  hint: {
    fontSize: 9,
    marginTop: 4,
  },
});
