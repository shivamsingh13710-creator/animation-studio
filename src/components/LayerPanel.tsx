import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import type { Theme } from '../theme';
import type { Layer } from '../types';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface LayerPanelProps {
  theme: Theme;
  layers: Layer[];
  activeLayerId: string | null;
  onSelectLayer: (layerId: string) => void;
  onAddLayer: () => void;
  onDeleteLayer: (layerId: string) => void;
  onToggleVisible: (layerId: string) => void;
  onToggleLocked: (layerId: string) => void;
  onMoveLayer: (layerId: string, direction: 'up' | 'down') => void;
}

function SmallBtn({
  icon,
  label,
  onPress,
  theme,
  danger,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  theme: Theme;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.smallBtn,
        {
          borderColor: theme.border,
          backgroundColor: theme.panelAlt,
          opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={14} color={danger ? theme.danger : theme.textDim} />
    </Pressable>
  );
}

export default function LayerPanel({
  theme,
  layers,
  activeLayerId,
  onSelectLayer,
  onAddLayer,
  onDeleteLayer,
  onToggleVisible,
  onToggleLocked,
  onMoveLayer,
}: LayerPanelProps) {
  // Display top layer first (higher index = top)
  const display = layers.map((l, idx) => ({ layer: l, idx })).reverse();

  return (
    <View style={[styles.root, { backgroundColor: theme.panel, borderLeftColor: theme.border }]}>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>Layers</Text>
        <Pressable
          onPress={onAddLayer}
          accessibilityRole="button"
          accessibilityLabel="Add layer"
          style={({ pressed }) => [styles.addBtn, { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 }]}
        >
          <MaterialCommunityIcons name="plus" size={16} color={theme.onAccent} />
          <Text style={[styles.addBtnText, { color: theme.onAccent }]}>Add</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {display.map(({ layer, idx }) => {
          const active = layer.id === activeLayerId;
          const isTop = idx === layers.length - 1;
          const isBottom = idx === 0;
          return (
            <Pressable
              key={layer.id}
              onPress={() => onSelectLayer(layer.id)}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: active ? theme.accentSoft : theme.panelAlt,
                  borderColor: active ? theme.accent : theme.border,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Layer ${layer.name}`}
              accessibilityState={{ selected: active }}
            >
              <View style={styles.rowTop}>
                <View style={styles.nameWrap}>
                  <MaterialCommunityIcons
                    name={active ? 'radiobox-marked' : 'radiobox-blank'}
                    size={14}
                    color={active ? theme.accent : theme.textFaint}
                  />
                  <Text style={[styles.layerName, { color: theme.text }]} numberOfLines={1}>
                    {layer.name}
                  </Text>
                </View>
                <Text style={[styles.count, { color: theme.textFaint }]}>{layer.strokes.length}</Text>
              </View>

              <View style={styles.rowActions}>
                <SmallBtn
                  icon={layer.visible ? 'eye-outline' : 'eye-off-outline'}
                  label={layer.visible ? 'Hide layer' : 'Show layer'}
                  onPress={() => onToggleVisible(layer.id)}
                  theme={theme}
                />
                <SmallBtn
                  icon={layer.locked ? 'lock-outline' : 'lock-open-variant-outline'}
                  label={layer.locked ? 'Unlock layer' : 'Lock layer'}
                  onPress={() => onToggleLocked(layer.id)}
                  theme={theme}
                />
                <SmallBtn
                  icon="arrow-up"
                  label="Move up"
                  onPress={() => onMoveLayer(layer.id, 'up')}
                  theme={theme}
                  disabled={isTop}
                />
                <SmallBtn
                  icon="arrow-down"
                  label="Move down"
                  onPress={() => onMoveLayer(layer.id, 'down')}
                  theme={theme}
                  disabled={isBottom}
                />
                <SmallBtn
                  icon="trash-can-outline"
                  label="Delete layer"
                  onPress={() => onDeleteLayer(layer.id)}
                  theme={theme}
                  danger
                  disabled={layers.length <= 1}
                />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: 180,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  header: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 8,
    gap: 8,
  },
  row: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    padding: 8,
    gap: 8,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  layerName: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  count: {
    fontSize: 10,
    fontWeight: '700',
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  smallBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
