import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type Resolution = '720p' | '1080p';
type Fps = 12 | 24;

type RecentProject = {
  id: string;
  title: string;
  subtitle: string;
  tint: string;
};

const BG = '#1F3A5F';
const BG_DARK = '#172C47';
const CARD = '#26466F';
const CARD_SOFT = '#2E5585';
const ACCENT = '#4DA3FF';
const ACCENT_DARK = '#2D7FD6';
const WHITE = '#FFFFFF';
const MUTED = 'rgba(255,255,255,0.68)';
const BORDER = 'rgba(255,255,255,0.55)';

const SAMPLE_PROJECTS: RecentProject[] = [
  { id: '1', title: 'Bouncy Ball', subtitle: '1080p · 12 FPS', tint: '#F6A04D' },
  { id: '2', title: 'Walk Cycle', subtitle: '720p · 24 FPS', tint: '#7BC8A4' },
  { id: '3', title: 'Night Sky', subtitle: '1080p · 12 FPS', tint: '#8AA7FF' },
];

export default function HomeScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [resolution, setResolution] = useState<Resolution>('1080p');
  const [fps, setFps] = useState<Fps>(12);
  const [activeTab, setActiveTab] = useState<'Home' | 'Projects' | 'Draw' | 'Export' | 'Settings'>('Home');
  const [projects, setProjects] = useState<RecentProject[]>(SAMPLE_PROJECTS);

  const canCreate = projectName.trim().length > 0;

  const resolutionLabel = useMemo(() => {
    return resolution === '720p' ? '1280 × 720 (720p)' : '1920 × 1080 (1080p)';
  }, [resolution]);

  const openNewAnimation = () => {
    setProjectName('');
    setResolution('1080p');
    setFps(12);
    setModalVisible(true);
  };

  const createProject = () => {
    const name = projectName.trim();
    if (!name) return;

    const newProject: RecentProject = {
      id: String(Date.now()),
      title: name,
      subtitle: `${resolution} · ${fps} FPS`,
      tint: ['#F6A04D', '#7BC8A4', '#8AA7FF', '#F28B82', '#A7D8F5'][projects.length % 5],
    };

    setProjects((prev) => [newProject, ...prev].slice(0, 8));
    setModalVisible(false);
    setActiveTab('Projects');
  };

  const renderProject = ({ item }: { item: RecentProject }) => (
    <Pressable
      style={({ pressed }) => [styles.projectCard, pressed && styles.pressed]}
      onPress={() => {
        // Placeholder action: in a real app this would open the editor.
        setActiveTab('Projects');
      }}
    >
      <View style={[styles.thumbnail, { backgroundColor: item.tint }]}>
        <View style={styles.thumbnailInner}>
          <MaterialCommunityIcons name="movie-open-outline" size={34} color="rgba(255,255,255,0.92)" />
          <View style={styles.thumbnailBadge}>
            <Text style={styles.thumbnailBadgeText}>FRAME 1</Text>
          </View>
        </View>
      </View>
      <Text style={styles.projectTitle} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.projectSubtitle} numberOfLines={1}>
        {item.subtitle}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={BG} />
      <View style={styles.container}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.logoRow}>
            <View style={styles.logoMark}>
              <MaterialCommunityIcons name="animation-play" size={22} color={WHITE} />
            </View>
            <View>
              <Text style={styles.logoText}>AnimToonz</Text>
              <Text style={styles.logoTagline}>Make every frame count</Text>
            </View>
          </View>

          <View style={styles.topActions}>
            <Pressable style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]} onPress={() => {}}>
              <MaterialCommunityIcons name="help-circle-outline" size={24} color={WHITE} />
            </Pressable>
            <Pressable style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]} onPress={() => {}}>
              <MaterialCommunityIcons name="cog-outline" size={24} color={WHITE} />
            </Pressable>
          </View>
        </View>

        {/* Hero / main actions */}
        <View style={styles.hero}>
          <Text style={styles.greeting}>What do you want to create?</Text>
          <Text style={styles.greetingSub}>Inspired by the clean studio feel of ibisPaint & Clip Studio.</Text>

          <View style={styles.circleActions}>
            <Pressable
              style={({ pressed }) => [styles.circleBtnWrap, pressed && styles.pressed]}
              onPress={() => setActiveTab('Projects')}
            >
              <View style={styles.circleBtn}>
                <MaterialCommunityIcons name="pencil-outline" size={42} color={WHITE} />
              </View>
              <Text style={styles.circleLabel}>My Gallery</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.circleBtnWrap, pressed && styles.pressed]}
              onPress={openNewAnimation}
            >
              <View style={styles.circleBtn}>
                <MaterialCommunityIcons name="plus" size={48} color={WHITE} />
              </View>
              <Text style={styles.circleLabel}>New Animation</Text>
            </Pressable>
          </View>
        </View>

        {/* Recent projects */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Projects</Text>
          <Pressable onPress={() => setActiveTab('Projects')}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>

        <FlatList
          data={projects}
          keyExtractor={(item) => item.id}
          renderItem={renderProject}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />

        <View style={styles.bottomSpacer} />
      </View>

      {/* Bottom navigation */}
      <View style={styles.bottomNav}>
        <NavItem
          label="Home"
          icon={activeTab === 'Home' ? 'home-variant' : 'home-variant-outline'}
          active={activeTab === 'Home'}
          onPress={() => setActiveTab('Home')}
        />
        <NavItem
          label="Projects"
          icon={activeTab === 'Projects' ? 'folder-multiple' : 'folder-multiple-outline'}
          active={activeTab === 'Projects'}
          onPress={() => setActiveTab('Projects')}
        />

        <Pressable
          style={({ pressed }) => [styles.drawBtnWrap, pressed && styles.pressed]}
          onPress={() => setActiveTab('Draw')}
        >
          <View style={styles.drawBtn}>
            <MaterialCommunityIcons name="brush" size={30} color={WHITE} />
          </View>
          <Text style={[styles.navLabel, styles.drawLabel, activeTab === 'Draw' && styles.navLabelActive]}>
            Draw
          </Text>
        </Pressable>

        <NavItem
          label="Export"
          icon={activeTab === 'Export' ? 'export-variant' : 'export-variant'}
          active={activeTab === 'Export'}
          onPress={() => setActiveTab('Export')}
        />
        <NavItem
          label="Settings"
          icon={activeTab === 'Settings' ? 'cog' : 'cog-outline'}
          active={activeTab === 'Settings'}
          onPress={() => setActiveTab('Settings')}
        />
      </View>

      {/* New Animation modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>New Animation</Text>
                <Text style={styles.modalSubtitle}>Set up your canvas and start drawing.</Text>
              </View>
              <Pressable onPress={() => setModalVisible(false)} style={styles.modalClose}>
                <MaterialCommunityIcons name="close" size={22} color={WHITE} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Project Name</Text>
            <TextInput
              value={projectName}
              onChangeText={setProjectName}
              placeholder="e.g. My first animation"
              placeholderTextColor="rgba(255,255,255,0.35)"
              style={styles.input}
              autoFocus
              returnKeyType="done"
            />

            <Text style={styles.fieldLabel}>Resolution</Text>
            <View style={styles.optionRow}>
              <OptionChip
                label="720p"
                sublabel="1280×720"
                selected={resolution === '720p'}
                onPress={() => setResolution('720p')}
              />
              <OptionChip
                label="1080p"
                sublabel="1920×1080"
                selected={resolution === '1080p'}
                onPress={() => setResolution('1080p')}
              />
            </View>
            <Text style={styles.fieldHint}>{resolutionLabel}</Text>

            <Text style={styles.fieldLabel}>FPS</Text>
            <View style={styles.optionRow}>
              <OptionChip label="12 FPS" sublabel="Classic" selected={fps === 12} onPress={() => setFps(12)} />
              <OptionChip label="24 FPS" sublabel="Smooth" selected={fps === 24} onPress={() => setFps(24)} />
            </View>

            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  !canCreate && styles.primaryBtnDisabled,
                  pressed && canCreate && styles.pressed,
                ]}
                onPress={createProject}
                disabled={!canCreate}
              >
                <MaterialCommunityIcons name="plus" size={18} color={WHITE} />
                <Text style={styles.primaryBtnText}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function NavItem({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={({ pressed }) => [styles.navItem, pressed && styles.pressed]} onPress={onPress}>
      <MaterialCommunityIcons name={icon} size={24} color={active ? ACCENT : 'rgba(255,255,255,0.72)'} />
      <Text style={[styles.navLabel, active && styles.navLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function OptionChip({
  label,
  sublabel,
  selected,
  onPress,
}: {
  label: string;
  sublabel: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionChip,
        selected && styles.optionChipSelected,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.optionChipLabel, selected && styles.optionChipLabelSelected]}>{label}</Text>
      <Text style={[styles.optionChipSub, selected && styles.optionChipSubSelected]}>{sublabel}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 8,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoMark: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: ACCENT_DARK,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  logoText: {
    color: WHITE,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  logoTagline: {
    color: MUTED,
    fontSize: 11,
    marginTop: 1,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  hero: {
    paddingTop: 18,
    paddingBottom: 10,
  },
  greeting: {
    color: WHITE,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  greetingSub: {
    color: MUTED,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
    paddingHorizontal: 20,
  },
  circleActions: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-start',
    marginTop: 30,
    marginBottom: 10,
  },
  circleBtnWrap: {
    alignItems: 'center',
    width: 150,
  },
  circleBtn: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 2.5,
    borderColor: BORDER,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
  },
  circleLabel: {
    color: WHITE,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 14,
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 12,
  },
  sectionTitle: {
    color: WHITE,
    fontSize: 18,
    fontWeight: '700',
  },
  seeAll: {
    color: ACCENT,
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    paddingRight: 8,
    paddingBottom: 6,
  },
  projectCard: {
    width: 160,
    marginRight: 14,
  },
  thumbnail: {
    height: 110,
    borderRadius: 16,
    padding: 10,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  thumbnailInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  thumbnailBadgeText: {
    color: WHITE,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  projectTitle: {
    color: WHITE,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
  },
  projectSubtitle: {
    color: MUTED,
    fontSize: 12,
    marginTop: 3,
  },
  bottomSpacer: {
    height: 96,
  },
  bottomNav: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 78,
    backgroundColor: BG_DARK,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    paddingBottom: 10,
    paddingTop: 8,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 58,
    paddingVertical: 6,
  },
  navLabel: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    marginTop: 4,
    fontWeight: '500',
  },
  navLabelActive: {
    color: ACCENT,
    fontWeight: '700',
  },
  drawBtnWrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 74,
    marginTop: -28,
  },
  drawBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: BG_DARK,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  drawLabel: {
    marginTop: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 14, 24, 0.62)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#234164',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  modalTitle: {
    color: WHITE,
    fontSize: 22,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: MUTED,
    fontSize: 13,
    marginTop: 4,
  },
  modalClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginLeft: 12,
  },
  fieldLabel: {
    color: WHITE,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 6,
  },
  input: {
    backgroundColor: BG_DARK,
    color: WHITE,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    marginBottom: 10,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  optionChip: {
    flex: 1,
    backgroundColor: BG_DARK,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  optionChipSelected: {
    backgroundColor: 'rgba(77,163,255,0.18)',
    borderColor: ACCENT,
  },
  optionChipLabel: {
    color: WHITE,
    fontSize: 15,
    fontWeight: '700',
  },
  optionChipLabelSelected: {
    color: WHITE,
  },
  optionChipSub: {
    color: MUTED,
    fontSize: 11,
    marginTop: 4,
  },
  optionChipSubSelected: {
    color: 'rgba(255,255,255,0.82)',
  },
  fieldHint: {
    color: MUTED,
    fontSize: 12,
    marginTop: 8,
    marginBottom: 6,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 22,
    gap: 10,
  },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  secondaryBtnText: {
    color: MUTED,
    fontSize: 15,
    fontWeight: '700',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ACCENT_DARK,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    gap: 6,
    minWidth: 112,
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
  },
});
