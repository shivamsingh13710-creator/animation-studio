import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { CanvasPreset } from '../types';
import { CANVAS_PRESETS } from '../utils/presets';

interface NewCanvasModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string, preset: CanvasPreset) => void;
}

export function NewCanvasModal({
  visible,
  onClose,
  onCreate,
}: NewCanvasModalProps) {
  const [name, setName] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<CanvasPreset>(
    CANVAS_PRESETS[0],
  );

  const handleCreate = () => {
    onCreate(name.trim() || 'Untitled animation', selectedPreset);
    setName('');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>START CREATING</Text>
              <Text style={styles.title}>New canvas</Text>
            </View>
            <Pressable
              accessibilityLabel="Close new canvas dialog"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Icon name="close" size={22} color="#B6BAC8" />
            </Pressable>
          </View>

          <Text style={styles.label}>PROJECT NAME</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Untitled animation"
            placeholderTextColor="#777C8D"
            maxLength={40}
            returnKeyType="done"
            style={styles.input}
          />

          <Text style={[styles.label, styles.presetLabel]}>CANVAS SIZE</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetList}
          >
            {CANVAS_PRESETS.map((preset) => {
              const selected = selectedPreset.id === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedPreset(preset)}
                  style={[
                    styles.presetCard,
                    selected && styles.presetCardSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.presetShape,
                      preset.width > preset.height && styles.presetLandscape,
                      preset.height > preset.width && styles.presetPortrait,
                      selected && styles.presetShapeSelected,
                    ]}
                  />
                  <Text style={styles.presetName}>{preset.name}</Text>
                  <Text style={styles.presetSize}>
                    {preset.width} × {preset.height}
                  </Text>
                  <Text style={styles.presetDescription}>
                    {preset.description}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            onPress={handleCreate}
            style={({ pressed }) => [
              styles.createButton,
              pressed && styles.createButtonPressed,
            ]}
          >
            <Icon name="plus" size={20} color="#10111A" />
            <Text style={styles.createButtonText}>Create canvas</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(5, 6, 12, 0.72)',
  },
  sheet: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 32,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: '#1B1D29',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  eyebrow: {
    color: '#A78BFA',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  title: {
    color: '#F5F4FA',
    fontSize: 26,
    fontWeight: '700',
    marginTop: 5,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#292B39',
  },
  label: {
    color: '#A5A8B7',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  input: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#343747',
    backgroundColor: '#222431',
    color: '#F5F4FA',
    fontSize: 15,
  },
  presetLabel: {
    marginTop: 25,
  },
  presetList: {
    gap: 10,
    paddingBottom: 2,
  },
  presetCard: {
    width: 148,
    padding: 14,
    borderWidth: 1,
    borderColor: '#343747',
    borderRadius: 16,
    backgroundColor: '#222431',
  },
  presetCardSelected: {
    borderColor: '#A78BFA',
    backgroundColor: '#2B2740',
  },
  presetShape: {
    width: 29,
    height: 29,
    borderWidth: 2,
    borderColor: '#898D9D',
    borderRadius: 6,
    marginBottom: 13,
  },
  presetLandscape: {
    width: 38,
    height: 23,
    marginTop: 3,
    marginBottom: 16,
  },
  presetPortrait: {
    width: 23,
    height: 38,
    marginLeft: 3,
    marginBottom: 10,
  },
  presetShapeSelected: {
    borderColor: '#B9A5FF',
    backgroundColor: 'rgba(167, 139, 250, 0.14)',
  },
  presetName: {
    color: '#F5F4FA',
    fontSize: 13,
    fontWeight: '700',
  },
  presetSize: {
    color: '#B0B3C0',
    fontSize: 10,
    marginTop: 5,
  },
  presetDescription: {
    color: '#777C8D',
    fontSize: 10,
    marginTop: 4,
  },
  createButton: {
    height: 54,
    marginTop: 24,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#B9A5FF',
  },
  createButtonPressed: {
    opacity: 0.82,
  },
  createButtonText: {
    color: '#10111A',
    fontSize: 15,
    fontWeight: '800',
  },
});
