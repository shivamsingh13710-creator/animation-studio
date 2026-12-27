import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Theme } from '../theme';

/**
 * Small segmented chip row for numeric choices (FPS, onion counts, …).
 * Value-based equality keeps it usable for any small option set.
 */
export interface SegmentedProps {
  options: number[];
  value: number;
  onChange: (value: number) => void;
  theme: Theme;
  formatLabel?: (value: number) => string;
}

export default function Segmented({ options, value, onChange, theme, formatLabel }: SegmentedProps) {
  return (
    <View style={[styles.segment, { backgroundColor: theme.panelAlt, borderColor: theme.border }]}>
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={formatLabel ? formatLabel(option) : String(option)}
            style={[styles.segmentItem, active && { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.segmentText, { color: active ? theme.onAccent : theme.textDim }]}>
              {formatLabel ? formatLabel(option) : String(option)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 2,
    gap: 2,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
