import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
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
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { RootStackScreenProps } from '../navigation/types';
import { useEditorStore } from '../store/useEditorStore';
import { useProjectStore } from '../store/useProjectStore';
import { getTheme, type Theme } from '../theme';
import type { FPS, PresetCategory, ProjectMeta } from '../types';
import NewCanvasModal, { type NewCanvasResult } from '../components/NewCanvasModal';

/**
 * Home / project manager (Phase 1).
 *
 * Shows every project as a card (cover, frame count, FPS, resolution, last
 * edited). Projects live 100% on-device in
 * `<documents>/projects/<id>/project.json` + `frames/`; the list itself comes
 * from the MMKV index maintained by `useProjectStore`.
 *
 * Android has no `Alert.prompt`, so new-project / rename / delete / card menu
 * are all custom Modals built in the app theme.
 */

type Props = RootStackScreenProps<'Home'>;

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface ResolutionPreset {
  key: string;
  label: string;
  width: number;
  height: number;
  hint: string;
}

const RESOLUTIONS: ResolutionPreset[] = [
  { key: 'hd', label: 'HD', width: 1280, height: 720, hint: '16:9 · YouTube' },
  { key: 'fhd', label: 'Full HD', width: 1920, height: 1080, hint: '16:9 · High quality' },
  { key: 'square', label: 'Square', width: 1080, height: 1080, hint: '1:1 · Social post' },
  { key: 'vertical', label: 'Vertical', width: 720, height: 1280, hint: '9:16 · Reels / Shorts' },
  { key: 'custom', label: 'Custom', width: 1280, height: 720, hint: 'Apna size' },
];

type Sheet =
  | { type: 'new' }
  | { type: 'menu'; project: ProjectMeta }
  | { type: 'rename'; project: ProjectMeta }
  | { type: 'delete'; project: ProjectMeta }
  | null;

function formatRelative(timestamp: number): string {
  const diff = Math.max(0, Date.now() - timestamp);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'abhi abhi';
  if (diff < hour) return `${Math.floor(diff / minute)} min pehle`;
  if (diff < day) return `${Math.floor(diff / hour)} ghante pehle`;
  if (diff < 7 * day) return `${Math.floor(diff / day)} din pehle`;
  const d = new Date(timestamp);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

// ---------------------------------------------------------------------------
// Header action button
// ---------------------------------------------------------------------------

function HeaderButton({
  icon,
  onPress,
  theme,
  label,
  tone = 'ghost',
}: {
  icon: IconName;
  onPress: () => void;
  theme: Theme;
  label: string;
  tone?: 'ghost' | 'accent';
}) {
  const accent = tone === 'accent';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.headerBtn,
        {
          backgroundColor: accent ? theme.accent : theme.panel,
          borderColor: accent ? theme.accent : theme.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={accent ? theme.onAccent : theme.text} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Project card
// ---------------------------------------------------------------------------

function ProjectCard({
  project,
  theme,
  busy,
  onOpen,
  onMenu,
}: {
  project: ProjectMeta;
  theme: Theme;
  busy: boolean;
  onOpen: () => void;
  onMenu: () => void;
}) {
  const initial = (project.name.trim()[0] ?? '?').toUpperCase();

  return (
    <Pressable
      onPress={onOpen}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={`Project ${project.name} kholein`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.panel, borderColor: theme.border, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.coverWrap, { backgroundColor: theme.paper }]}>
        {project.coverUri ? (
          <Image source={{ uri: project.coverUri }} style={styles.cover} resizeMode="cover" fadeDuration={120} />
        ) : (
          // Until thumbnails arrive (Phase 2+), show a clean paper placeholder
          // with the project's initial.
          <View style={styles.coverBlank}>
            <Text style={styles.coverInitial}>{initial}</Text>
            <View style={styles.coverBlankRow}>
              <MaterialCommunityIcons name="movie-open-outline" size={12} color="rgba(0,0,0,0.42)" />
              <Text style={styles.coverBlankText}>Blank canvas</Text>
            </View>
          </View>
        )}

        <View style={styles.coverBadgeRow} pointerEvents="none">
          <View style={styles.coverBadge}>
            <MaterialCommunityIcons name="filmstrip" size={11} color="#FFFFFF" />
            <Text style={styles.coverBadgeText}>
              {project.frameCount} {project.frameCount === 1 ? 'frame' : 'frames'}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={onMenu}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${project.name} ke options`}
          style={({ pressed }) => [styles.cardMenuBtn, { opacity: pressed ? 0.7 : 1 }]}
        >
          <MaterialCommunityIcons name="dots-vertical" size={18} color="#FFFFFF" />
        </Pressable>

        {busy ? (
          <View style={styles.busyOverlay}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}
      </View>

      <View style={styles.cardBody}>
        <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
          {project.name}
        </Text>
        <Text style={[styles.cardMeta, { color: theme.textDim }]} numberOfLines={1}>
          {project.fps} FPS · {project.width}×{project.height}
        </Text>
        <Text style={[styles.cardTime, { color: theme.textFaint }]} numberOfLines={1}>
          {formatRelative(project.updatedAt)}
        </Text>
      </View>
    </Pressable>
  );
}

function SheetAction({
  icon,
  label,
  hint,
  theme,
  onPress,
  danger,
}: {
  icon: IconName;
  label: string;
  hint: string;
  theme: Theme;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.sheetAction, { backgroundColor: pressed ? theme.panelAlt : 'transparent' }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={[styles.sheetActionIcon, { backgroundColor: danger ? 'rgba(229,72,77,0.14)' : theme.accentSoft }]}>
        <MaterialCommunityIcons name={icon} size={20} color={danger ? theme.danger : theme.accent} />
      </View>
      <View style={styles.sheetActionText}>
        <Text style={[styles.sheetActionLabel, { color: danger ? theme.danger : theme.text }]}>{label}</Text>
        <Text style={[styles.sheetActionHint, { color: theme.textDim }]}>{hint}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={theme.textFaint} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Home screen
// ---------------------------------------------------------------------------

export default function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const themeMode = useEditorStore((s) => s.settings.theme);
  const defaultFps = useEditorStore((s) => s.settings.defaultFps);
  const theme = useMemo(() => getTheme(themeMode), [themeMode]);

  const projects = useProjectStore((s) => s.projects);
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const createProject = useProjectStore((s) => s.createProject);
  const renameProject = useProjectStore((s) => s.renameProject);
  const deleteProject = useProjectStore((s) => s.deleteProject);
  const duplicateProject = useProjectStore((s) => s.duplicateProject);

  const [sheet, setSheet] = useState<Sheet>(null);

  const [showNewCanvas, setShowNewCanvas] = useState(false);
  const [creating, setCreating] = useState(false);

  // Rename form
  const [renameDraft, setRenameDraft] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Small bottom toast for non-fatal feedback.
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<FlatList<ProjectMeta>>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [activeTab, setActiveTab] = useState<'home' | 'projects'>('home');

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  // Reload the MMKV index whenever Home gets focus (e.g. returning from Editor).
  useFocusEffect(
    useCallback(() => {
      loadProjects();
    }, [loadProjects]),
  );

    const openNewProject = useCallback((_category: PresetCategory = 'animation') => {
    setCreating(false);
    setShowNewCanvas(true);
  }, []);

  const closeSheet = useCallback(() => {
    if (renaming || deleting) return;
    setSheet(null);
  }, [renaming, deleting]);

  const handleCreate = async (result: NewCanvasResult) => {
    if (creating) return;
    setCreating(true);
    try {
      const projectId = await createProject(result);
      setShowNewCanvas(false);
      setCreating(false);
      navigation.navigate('Editor', { projectId });
    } catch (error) {
      console.warn('[home] create failed', error);
      setCreating(false);
      showToast('Project nahi ban paya. Storage space check karein.');
    }
  };

  const handleRename = async () => {
    if (!sheet || sheet.type !== 'rename' || renaming) return;
    const clean = renameDraft.trim();
    if (!clean) {
      showToast('Naam khali nahi ho sakta.');
      return;
    }
    setRenaming(true);
    try {
      await renameProject(sheet.project.id, clean);
      setRenaming(false);
      setSheet(null);
    } catch (error) {
      console.warn('[home] rename failed', error);
      setRenaming(false);
      showToast('Rename nahi ho paya. Dobara try karein.');
    }
  };

  const handleDelete = async () => {
    if (!sheet || sheet.type !== 'delete' || deleting) return;
    const target = sheet.project;
    setDeleting(true);
    try {
      await deleteProject(target.id);
      setDeleting(false);
      setSheet(null);
      showToast(`"${target.name}" delete ho gaya.`);
    } catch (error) {
      console.warn('[home] delete failed', error);
      setDeleting(false);
      setSheet(null);
      showToast('Delete nahi ho paya. Dobara try karein.');
    }
  };

  const handleDuplicate = async (project: ProjectMeta) => {
    if (busyId) return;
    setSheet(null);
    setBusyId(project.id);
    try {
      const result = await duplicateProject(project.id);
      setBusyId(null);
      if (result.id) {
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
        showToast('Duplicate ban gaya — "Copy" naam se list me hai.');
      } else {
        showToast(result.error ?? 'Duplicate nahi ho paya.');
      }
    } catch (error) {
      console.warn('[home] duplicate failed', error);
      setBusyId(null);
      showToast('Duplicate nahi ho paya.');
    }
  };

  const renderItem = useCallback(
    ({ item }: { item: ProjectMeta }) => (
      <ProjectCard
        project={item}
        theme={theme}
        busy={busyId === item.id}
        onOpen={() => navigation.navigate('Editor', { projectId: item.id })}
        onMenu={() => setSheet({ type: 'menu', project: item })}
      />
    ),
    [theme, busyId, navigation],
  );

  const openRecentProject = useCallback(() => {
    if (projects.length === 0) {
      showToast('Pehle koi project banayein.');
      openNewProject();
      return;
    }
    navigation.navigate('Editor', { projectId: projects[0].id });
  }, [projects, navigation, showToast, openNewProject]);

  const openExportFlow = useCallback(() => {
    if (projects.length === 0) {
      showToast('Export ke liye pehle project banayein.');
      openNewProject();
      return;
    }
    navigation.navigate('Editor', { projectId: projects[0].id, openExport: true });
  }, [projects, navigation, showToast, openNewProject]);

  const goToGallery = useCallback(() => {
    setActiveTab('projects');
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    });
  }, []);

  const totalFrames = useMemo(
    () => projects.reduce((sum, p) => sum + (p.frameCount || 0), 0),
    [projects],
  );

  
  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* ---------------- Header ---------------- */}
      <View style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: theme.border }]}>
        <View style={styles.brandRow}>
          <View style={[styles.brandIcon, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
            <MaterialCommunityIcons name="movie-open-outline" size={22} color={theme.accent} />
          </View>
          <View style={styles.brandText}>
            <Text style={[styles.brandTitle, { color: theme.text }]}>
              Toon<Text style={{ color: theme.accent }}>Studio</Text>
            </Text>
            <Text style={[styles.brandSub, { color: theme.textDim }]} numberOfLines={1}>
              Offline 2D frame-by-frame studio
            </Text>
          </View>
          <HeaderButton
            icon="cog-outline"
            label="Settings kholein"
            theme={theme}
            onPress={() => navigation.navigate('Settings')}
          />
          <HeaderButton icon="plus" label="Naya project banayein" theme={theme} tone="accent" onPress={() => openNewProject()} />
        </View>

        {projects.length > 0 ? (
          <View style={styles.statsRow}>
            <View style={[styles.statChip, { backgroundColor: theme.panel, borderColor: theme.border }]}>
              <MaterialCommunityIcons name="folder-outline" size={13} color={theme.accent} />
              <Text style={[styles.statText, { color: theme.textDim }]}>
                {projects.length} project{projects.length === 1 ? '' : 's'}
              </Text>
            </View>
            <View style={[styles.statChip, { backgroundColor: theme.panel, borderColor: theme.border }]}>
              <MaterialCommunityIcons name="filmstrip" size={13} color={theme.accent} />
              <Text style={[styles.statText, { color: theme.textDim }]}>{totalFrames} frames</Text>
            </View>
            <View style={[styles.statChip, { backgroundColor: theme.panel, borderColor: theme.border }]}>
              <MaterialCommunityIcons name="cloud-off-outline" size={13} color={theme.accent} />
              <Text style={[styles.statText, { color: theme.textDim }]}>100% offline</Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* ---------------- Project grid ---------------- */}
      <FlatList
        ref={listRef}
        data={projects}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={[
          styles.gridContent,
          { paddingBottom: insets.bottom + 28 },
          projects.length === 0 && styles.gridContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.panel, borderColor: theme.border }]}>
              <MaterialCommunityIcons name="animation-outline" size={52} color={theme.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Abhi koi project nahi hai</Text>
            <Text style={[styles.emptyText, { color: theme.textDim }]}>
              Apna pehla animation banayein — project banaiye, phir canvas, layers aur timeline ke saath frames draw karein.
            </Text>
            <Pressable
              onPress={() => openNewProject()}
              style={({ pressed }) => [styles.emptyBtn, { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Pehla project banayein"
            >
              <MaterialCommunityIcons name="plus" size={19} color={theme.onAccent} />
              <Text style={[styles.emptyBtnText, { color: theme.onAccent }]}>Naya Project banayein</Text>
            </Pressable>
          </View>
        }
      />

      {/* ---------------- Toast ---------------- */}
      {toast ? (
        <View style={[styles.toastWrap, { bottom: insets.bottom + 18 }]} pointerEvents="none">
          <View style={[styles.toast, { backgroundColor: theme.panelRaised, borderColor: theme.border }]}>
            <Text style={[styles.toastText, { color: theme.text }]}>{toast}</Text>
          </View>
        </View>
      ) : null}

            <NewCanvasModal
        visible={showNewCanvas}
        theme={theme}
        defaultFps={defaultFps === 24 ? 24 : 12}
        creating={creating}
        onClose={() => { if (!creating) setShowNewCanvas(false); }}
        onCreate={(result) => { void handleCreate(result); }}
        onToast={showToast}
      />

{/* ---------------- Card menu sheet ---------------- */}
      <Modal
        visible={sheet?.type === 'menu'}
        transparent
        animationType="slide"
        onRequestClose={closeSheet}
        statusBarTranslucent
      >
        <View style={styles.sheetBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} accessibilityLabel="Menu band karein" />
          <View
            style={[
              styles.sheetCard,
              { backgroundColor: theme.panel, borderColor: theme.border, paddingBottom: insets.bottom + 14 },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
            {sheet?.type === 'menu' ? (
              <>
                <View style={styles.sheetHead}>
                  <Text style={[styles.sheetTitle, { color: theme.text }]} numberOfLines={1}>
                    {sheet.project.name}
                  </Text>
                  <Text style={[styles.sheetSub, { color: theme.textDim }]}>
                    {sheet.project.frameCount} {sheet.project.frameCount === 1 ? 'frame' : 'frames'} · {sheet.project.fps} FPS ·{' '}
                    {sheet.project.width}×{sheet.project.height}
                  </Text>
                </View>

                <SheetAction
                  icon="pencil-outline"
                  label="Rename"
                  hint="Project ka naam badlein"
                  theme={theme}
                  onPress={() => {
                    setRenameDraft(sheet.project.name);
                    setRenaming(false);
                    setSheet({ type: 'rename', project: sheet.project });
                  }}
                />
                <SheetAction
                  icon="content-copy"
                  label="Duplicate"
                  hint="Frames + layers ki alag copy banayein"
                  theme={theme}
                  onPress={() => handleDuplicate(sheet.project)}
                />
                <SheetAction
                  icon="delete-outline"
                  label="Delete"
                  hint="Permanently delete karein"
                  theme={theme}
                  danger
                  onPress={() => {
                    setDeleting(false);
                    setSheet({ type: 'delete', project: sheet.project });
                  }}
                />
              </>
            ) : null}
            <Pressable
              onPress={closeSheet}
              style={({ pressed }) => [
                styles.sheetCancel,
                { backgroundColor: theme.panelAlt, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.sheetCancelText, { color: theme.text }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  brandText: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    marginLeft: 2,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    marginLeft: 2,
  },
  helpCard: {
    marginTop: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  helpTitle: { fontSize: 12, fontWeight: '800' },
  helpText: { fontSize: 11, lineHeight: 16, fontWeight: '500' },
  homeTop: { gap: 14, marginBottom: 6 },
  actionRow: { flexDirection: 'row', gap: 12 },
  actionCard: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    padding: 14,
    minHeight: 128,
    justifyContent: 'space-between',
  },
  actionCardPrimary: {},
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { fontSize: 15, fontWeight: '900', marginTop: 10 },
  actionHint: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '900' },
  sectionSub: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  seeAll: { fontSize: 12, fontWeight: '800' },
  gridContentEmptyGrow: { flexGrow: 1 },
  bottomNav: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  navItem: { alignItems: 'center', justifyContent: 'center', gap: 3, minWidth: 56, paddingVertical: 4 },
  navLabel: { fontSize: 10, fontWeight: '700' },
  navCenterWrap: { alignItems: 'center', justifyContent: 'center', minWidth: 72, marginTop: -18 },
  navCenterBtn: {
    width: 58, height: 58, borderRadius: 29,
    alignItems: 'center', justifyContent: 'center',
    elevation: 6,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statText: {
    fontSize: 11,
    fontWeight: '700',
  },
  gridContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    gap: 12,
  },
  gridContentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  gridRow: {
    gap: 12,
  },
  card: {
    flex: 1,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  coverWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    position: 'relative',
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverBlank: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  coverInitial: {
    fontSize: 46,
    fontWeight: '900',
    color: 'rgba(0,0,0,0.10)',
    lineHeight: 52,
  },
  coverBlankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  coverBlankText: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(0,0,0,0.45)',
    letterSpacing: 0.2,
  },
  coverBadgeRow: {
    position: 'absolute',
    left: 7,
    bottom: 7,
    flexDirection: 'row',
  },
  coverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.62)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  coverBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  cardMenuBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardMeta: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  cardTime: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 26,
    gap: 12,
  },
  emptyIcon: {
    width: 108,
    height: 108,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    fontWeight: '500',
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 6,
  },
  emptyBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toast: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '100%',
  },
  toastText: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  presetRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  presetCard: { width: '48%', borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 10, gap: 4 },
  presetCardLabel: { fontSize: 13, fontWeight: '800' },
  presetCardSize: { fontSize: 10, fontWeight: '600' },
  fpsHint: { fontSize: 10, fontWeight: '600', flex: 1, alignSelf: 'center' },
  presetChip: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  presetChipLabel: { fontSize: 12, fontWeight: '800' },
  inputSmall: { paddingVertical: 10 },
  fpsChip: { flexDirection: 'row', alignItems: 'baseline', gap: 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  fpsChipValue: { fontSize: 14, fontWeight: '900' },
  fpsChipUnit: { fontSize: 10, fontWeight: '700' },
  summaryBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 10, marginTop: 14 },
  summaryText: { flex: 1, fontSize: 11, lineHeight: 16, fontWeight: '600' },
  ghostBtn: { paddingVertical: 10, paddingHorizontal: 8 },
  ghostBtnText: { fontSize: 12, fontWeight: '700' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  primaryBtnText: { fontSize: 13, fontWeight: '900' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
  },
  modalCardSmall: {
    maxWidth: 380,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  resOption: {
    width: '31%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 8,
    gap: 1,
  },
  resLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  resDims: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  resHint: {
    fontSize: 10,
    fontWeight: '600',
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: 10,
  },
  customField: {
    flex: 1,
    gap: 4,
  },
  customLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  customInput: {
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  customTimes: {
    marginBottom: 13,
  },
  customHint: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
    marginTop: 6,
  },
  fpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fpsOption: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  fpsValue: {
    fontSize: 17,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  fpsUnit: {
    fontSize: 11,
    fontWeight: '800',
  },
  fpsHelp: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  modalNote: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  btnGhost: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  deleteText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
    marginTop: 2,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetCard: {
    width: '100%',
    maxWidth: 520,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 10,
  },
  sheetHead: {
    paddingHorizontal: 6,
    paddingBottom: 10,
    gap: 2,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  sheetSub: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sheetAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  sheetActionIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetActionText: {
    flex: 1,
    gap: 1,
  },
  sheetActionLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  sheetActionHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  sheetCancel: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 8,
  },
  sheetCancelText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
