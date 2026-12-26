import React, { useEffect, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Canvas, Circle } from '@shopify/react-native-skia';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { NewCanvasModal } from '../components/NewCanvasModal';
import type { CanvasPreset } from '../types';
import { useProjectStore } from '../store/useProjectStore';

export function HomeScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const projects = useProjectStore((state) => state.projects);
  const createProject = useProjectStore((state) => state.createProject);
  const pulse = useSharedValue(0.88);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1400 }), -1, true);
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: pulse.value }],
  }));

  const handleCreate = (name: string, preset: CanvasPreset) => {
    createProject(name, preset);
    setModalVisible(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Icon name="motion-play" size={21} color="#171421" />
            </View>
            <Text style={styles.brandText}>FRAME / FLOW</Text>
          </View>
          <Pressable
            accessibilityLabel="Open settings"
            accessibilityRole="button"
            style={styles.avatar}
          >
            <Icon name="tune-variant" size={20} color="#D4D0E4" />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>YOUR CREATIVE SPACE</Text>
          <Text style={styles.heading}>Make ideas{'\n'}move.</Text>
          <Text style={styles.subtitle}>
            Bring your next animation to life.
          </Text>

          <View style={styles.heroArt}>
            <View style={[styles.artOrb, styles.artOrbOne]} />
            <View style={[styles.artOrb, styles.artOrbTwo]} />
            <View style={[styles.artOrb, styles.artOrbThree]} />
            <Animated.View style={[styles.artPulse, pulseStyle]} />
            <View style={styles.artRing} />
            <Text style={styles.artCaption}>PLAY WITH MOTION</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setModalVisible(true)}
            style={({ pressed }) => [
              styles.newProjectButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Icon name="plus" size={21} color="#171421" />
            <Text style={styles.newProjectButtonText}>New animation</Text>
            <Icon name="arrow-right" size={20} color="#171421" />
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Recent projects</Text>
            <Text style={styles.sectionSubtitle}>
              {projects.length === 0
                ? 'Your next great idea starts here'
                : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}
            </Text>
          </View>
          {projects.length > 0 && (
            <Text style={styles.sectionAction}>ON THIS DEVICE</Text>
          )}
        </View>

        {projects.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Icon name="movie-open-outline" size={24} color="#B9A5FF" />
            </View>
            <Text style={styles.emptyTitle}>No projects yet</Text>
            <Text style={styles.emptyText}>
              Create a canvas and start experimenting with motion.
            </Text>
          </View>
        ) : (
          <View style={styles.projectList}>
            {projects.map((project) => (
              <View key={project.id} style={styles.projectCard}>
                <View style={styles.preview}>
                  <Canvas style={styles.previewCanvas}>
                    <Circle cx={44} cy={44} r={30} color="#28243C" />
                    <Circle cx={44} cy={44} r={19} color="#A78BFA" />
                    <Circle cx={52} cy={35} r={7} color="#F0ABFC" />
                  </Canvas>
                </View>
                <View style={styles.projectInfo}>
                  <Text style={styles.projectName} numberOfLines={1}>
                    {project.name}
                  </Text>
                  <Text style={styles.projectMeta}>
                    {project.width} × {project.height} · {project.fps} FPS
                  </Text>
                  <Text style={styles.projectDate}>
                    Edited {new Date(project.updatedAt).toLocaleDateString()}
                  </Text>
                </View>
                <Icon name="chevron-right" size={22} color="#777C8D" />
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footer}>DESIGNED TO KEEP YOU IN THE FLOW</Text>
      </ScrollView>

      <NewCanvasModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onCreate={handleCreate}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#11121A',
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  topBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: '#B9A5FF',
  },
  brandText: {
    color: '#E5E2EF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  avatar: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#303240',
    borderRadius: 13,
    backgroundColor: '#1B1D29',
  },
  hero: {
    paddingTop: 34,
  },
  eyebrow: {
    color: '#B9A5FF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  heading: {
    color: '#F7F5FB',
    fontSize: 50,
    fontWeight: '800',
    letterSpacing: -2.2,
    lineHeight: 54,
    marginTop: 14,
  },
  subtitle: {
    color: '#A4A6B4',
    fontSize: 15,
    marginTop: 12,
  },
  heroArt: {
    height: 178,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 22,
    marginBottom: 20,
    borderRadius: 24,
    backgroundColor: '#1B1A29',
  },
  artRing: {
    width: 120,
    height: 120,
    borderWidth: 1,
    borderColor: 'rgba(185, 165, 255, 0.2)',
    borderRadius: 60,
  },
  artOrb: {
    position: 'absolute',
    borderRadius: 99,
  },
  artOrbOne: {
    width: 9,
    height: 9,
    top: 36,
    left: '28%',
    backgroundColor: '#F0ABFC',
  },
  artOrbTwo: {
    width: 6,
    height: 6,
    bottom: 45,
    right: '26%',
    backgroundColor: '#7DD3FC',
  },
  artOrbThree: {
    width: 5,
    height: 5,
    top: 55,
    right: '34%',
    backgroundColor: '#B9A5FF',
  },
  artPulse: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#F0ABFC',
    shadowColor: '#F0ABFC',
    shadowOpacity: 0.8,
    shadowRadius: 18,
  },
  artCaption: {
    position: 'absolute',
    bottom: 16,
    color: '#77758B',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 2,
  },
  newProjectButton: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: '#B9A5FF',
  },
  newProjectButtonText: {
    flex: 1,
    color: '#171421',
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 10,
  },
  buttonPressed: {
    opacity: 0.82,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 34,
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#F5F4FA',
    fontSize: 18,
    fontWeight: '700',
  },
  sectionSubtitle: {
    color: '#858898',
    fontSize: 12,
    marginTop: 5,
  },
  sectionAction: {
    color: '#858898',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  emptyCard: {
    minHeight: 158,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
    borderWidth: 1,
    borderColor: '#292B38',
    borderRadius: 20,
    backgroundColor: '#191A24',
  },
  emptyIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#2B2740',
  },
  emptyTitle: {
    color: '#E9E7F1',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 12,
  },
  emptyText: {
    maxWidth: 230,
    color: '#858898',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 5,
  },
  projectList: {
    gap: 10,
  },
  projectCard: {
    minHeight: 94,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#292B38',
    borderRadius: 18,
    backgroundColor: '#191A24',
  },
  preview: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: '#242233',
  },
  previewCanvas: {
    width: 88,
    height: 88,
  },
  projectInfo: {
    flex: 1,
    marginLeft: 14,
  },
  projectName: {
    color: '#F0EEF7',
    fontSize: 14,
    fontWeight: '700',
  },
  projectMeta: {
    color: '#A4A6B4',
    fontSize: 11,
    marginTop: 5,
  },
  projectDate: {
    color: '#777C8D',
    fontSize: 10,
    marginTop: 4,
  },
  footer: {
    color: '#555969',
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 1.4,
    marginTop: 30,
  },
});
