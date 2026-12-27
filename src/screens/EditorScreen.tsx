import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DrawingCanvas from '../components/Canvas';
import LayerPanel from '../components/LayerPanel';
import type { RootStackScreenProps } from '../navigation/types';
import { useEditorStore } from '../store/useEditorStore';
import { useProjectStore } from '../store/useProjectStore';
import { getTheme } from '../theme';
import type { Stroke, StrokeTool } from '../types';
import { loadProject, saveProject } from '../utils/storage';
import { exportGIF, exportMP4, exportPNGSequence, type ExportProgress } from '../utils/export';
import AudioTimeline from '../components/AudioTimeline';
import AudioTrackPanel from '../components/AudioTrackPanel';
import ColorPicker from '../components/ColorPicker';
import { audioEngine } from '../audio/AudioEngine';
import { VoiceRecorder } from '../audio/voiceRecorder';
import { useAudioStore } from '../store/useAudioStore';
import { deleteAudioTrackFile, importAudioToProject, persistRecordedVoice } from '../utils/audio';
import type { AudioTrack } from '../types';

type Props = RootStackScreenProps<'Editor'>;
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const QUICK_COLORS = ['#000000', '#FFFFFF', '#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#007AFF', '#AF52DE'];

function fmtTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function EditorScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { projectId, openExport } = route.params;
  const themeMode = useEditorStore((s) => s.settings.theme);
  const theme = useMemo(() => getTheme(themeMode), [themeMode]);

  const project = useEditorStore((s) => s.project);
  const currentFrameIndex = useEditorStore((s) => s.currentFrameIndex);
  const activeTool = useEditorStore((s) => s.activeTool);
  const activeColor = useEditorStore((s) => s.activeColor);
  const brushSize = useEditorStore((s) => s.brushSize);
  const opacity = useEditorStore((s) => s.opacity);
  const onionSkinEnabled = useEditorStore((s) => s.onionSkinEnabled);
  const activeLayerId = useEditorStore((s) => s.activeLayerId);
  const dirty = useEditorStore((s) => s.dirty);

  const openProject = useEditorStore((s) => s.openProject);
  const closeProject = useEditorStore((s) => s.closeProject);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const setActiveColor = useEditorStore((s) => s.setActiveColor);
  const setBrushSize = useEditorStore((s) => s.setBrushSize);
  const setOpacity = useEditorStore((s) => s.setOpacity);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const commitStrokeToLayer = useEditorStore((s) => s.commitStrokeToLayer);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const history = useEditorStore((s) => s.history);
  const setActiveLayerId = useEditorStore((s) => s.setActiveLayerId);
  const addLayer = useEditorStore((s) => s.addLayer);
  const deleteLayer = useEditorStore((s) => s.deleteLayer);
  const toggleLayerVisible = useEditorStore((s) => s.toggleLayerVisible);
  const toggleLayerLocked = useEditorStore((s) => s.toggleLayerLocked);
  const moveLayer = useEditorStore((s) => s.moveLayer);
  const addFrame = useEditorStore((s) => s.addFrame);
  const duplicateFrame = useEditorStore((s) => s.duplicateFrame);
  const deleteFrame = useEditorStore((s) => s.deleteFrame);
  const setCurrentFrameIndex = useEditorStore((s) => s.setCurrentFrameIndex);
  const markSaved = useEditorStore((s) => s.markSaved);
  const setProject = useEditorStore((s) => s.setProject);

  const upsertMeta = useProjectStore((s) => s.upsertMeta);

  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [showLayers, setShowLayers] = useState(false);
  const [showTimeline, setShowTimeline] = useState(true);
  const [showColorPanel, setShowColorPanel] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showToolRow, setShowToolRow] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [stabilizerOn, setStabilizerOn] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const projectRef = useRef(project);
  projectRef.current = project;
  const playingRef = useRef(false);
  const playTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResultMsg, setExportResultMsg] = useState<string | null>(null);

  // Audio
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const recorderRef = useRef<VoiceRecorder | null>(null);
  const activeAudioTrackId = useAudioStore((s) => s.activeAudioTrackId);
  const setActiveAudioTrack = useAudioStore((s) => s.setActiveAudioTrack);
  const isAudioPlaying = useAudioStore((s) => s.isAudioPlaying);
  const setAudioPlaying = useAudioStore((s) => s.setAudioPlaying);
  const setAudioClockMs = useAudioStore((s) => s.setAudioClockMs);
  const masterVolume = useAudioStore((s) => s.masterVolume);
  const setMasterVolume = useAudioStore((s) => s.setMasterVolume);
  const addAudioTrack = useEditorStore((s) => s.addAudioTrack);
  const updateAudioTrack = useEditorStore((s) => s.updateAudioTrack);
  const removeAudioTrack = useEditorStore((s) => s.removeAudioTrack);

  useEffect(() => { if (openExport) setExportModalOpen(true); }, [openExport]);

  // Load project
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setMissing(false);
      try {
        const loaded = await loadProject(projectId);
        if (cancelled) return;
        if (!loaded) { setMissing(true); closeProject(); }
        else { openProject(loaded); }
      } catch (error) {
        console.warn('[editor] load failed', error);
        if (!cancelled) { setMissing(true); closeProject(); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, openProject, closeProject]);

  const doSave = useCallback(async (reason: 'manual' | 'auto' | 'exit') => {
    const p = projectRef.current;
    if (!p || savingRef.current) return;
    if (reason === 'auto' && !useEditorStore.getState().dirty) return;
    savingRef.current = true; setSaving(true);
    try {
      await saveProject(p);
      markSaved(Date.now());
      upsertMeta({ id: p.id, name: p.name, width: p.width, height: p.height, fps: p.fps, createdAt: p.createdAt, updatedAt: p.updatedAt, frameCount: p.frames.length });
    } catch (error) {
      console.warn('[editor] save failed', error);
    } finally { savingRef.current = false; setSaving(false); }
  }, [markSaved, upsertMeta]);

  const autoSaveIntervalSec = useEditorStore((s) => s.settings.autoSaveIntervalSec);
  useEffect(() => {
    const sec = Math.max(5, autoSaveIntervalSec || 30);
    const t = setInterval(() => { void doSave('auto'); }, sec * 1000);
    return () => clearInterval(t);
  }, [doSave, autoSaveIntervalSec]);

  useEffect(() => {
    return () => {
      const p = projectRef.current;
      if (p && useEditorStore.getState().dirty) {
        void saveProject(p).then(() => useEditorStore.getState().markSaved(Date.now())).catch(() => {});
      }
      if (playTimerRef.current) clearInterval(playTimerRef.current);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const frame = project?.frames[currentFrameIndex] ?? null;
  const layers = frame?.layers ?? [];
  const canUndo = !!frame && (history[frame.id]?.past.length ?? 0) > 0;
  const canRedo = !!frame && (history[frame.id]?.future.length ?? 0) > 0;

  const prevFrames = useMemo(() => {
    if (!project) return [];
    const start = Math.max(0, currentFrameIndex - 3);
    return project.frames.slice(start, currentFrameIndex);
  }, [project, currentFrameIndex]);
  const nextFrame = useMemo(() => (project?.frames[currentFrameIndex + 1] ?? null), [project, currentFrameIndex]);

  const stopPlayback = useCallback(() => {
    playingRef.current = false;
    setIsPlaying(false);
    if (playTimerRef.current) { clearInterval(playTimerRef.current); playTimerRef.current = null; }
  }, []);

  const startPlayback = useCallback(() => {
    const p = projectRef.current;
    if (!p || p.frames.length === 0) return;
    stopPlayback();
    playingRef.current = true;
    setIsPlaying(true);
    const ms = Math.max(40, Math.round(1000 / (p.fps || 12)));
    playTimerRef.current = setInterval(() => {
      const cur = useEditorStore.getState();
      const proj = cur.project;
      if (!proj || proj.frames.length === 0) return;
      const next = (cur.currentFrameIndex + 1) % proj.frames.length;
      useEditorStore.getState().setCurrentFrameIndex(next);
    }, ms);
  }, [stopPlayback]);

  const togglePlayback = useCallback(() => {
    if (playingRef.current) stopPlayback(); else startPlayback();
  }, [startPlayback, stopPlayback]);

  // Stop playback if project/fps changes drastically or unmount handled above
  useEffect(() => { if (isPlaying) { startPlayback(); } }, [project?.fps]); // restart with new fps

  // -------------------- Audio sync --------------------
  const audioTracks = project?.audioTracks ?? [];
  const hasAudio = audioTracks.length > 0;

  useEffect(() => {
    audioEngine.setTracks(audioTracks, project?.fps ?? 12);
    void audioEngine.preload(audioTracks, project?.fps ?? 12);
  }, [audioTracks, project?.fps]);

  useEffect(() => {
    const unsub = audioEngine.subscribe((s) => {
      setAudioPlaying(s.isPlaying);
      setAudioClockMs(s.masterMs);
      if (!s.isPlaying) return;
      // Drive frame from master clock (audio master) to prevent drift.
      const p = projectRef.current;
      if (!p) return;
      const frame = Math.floor((Math.max(0, s.masterMs) / 1000) * Math.max(1, p.fps));
      const clamped = Math.max(0, Math.min(frame, p.frames.length - 1));
      if (useEditorStore.getState().currentFrameIndex !== clamped) {
        useEditorStore.getState().setCurrentFrameIndex(clamped);
      }
    });
    return () => { unsub(); };
  }, [setAudioClockMs, setAudioPlaying]);

  useEffect(() => { return () => { void audioEngine.dispose(); }; }, []);

  const projectMsForFrame = useCallback((frameIndex: number) => {
    const fps = projectRef.current?.fps ?? 12;
    return (Math.max(0, frameIndex) / Math.max(1, fps)) * 1000;
  }, []);

  const startAudioPlayback = useCallback(async () => {
    const p = projectRef.current;
    if (!p) return;
    stopPlayback();
    const ms = projectMsForFrame(useEditorStore.getState().currentFrameIndex);
    try {
      await audioEngine.playFromProjectMs(ms);
    } catch (e) {
      console.warn('[audio] play failed', e);
    }
  }, [projectMsForFrame, stopPlayback]);

  const stopAudioPlayback = useCallback(async () => {
    try { await audioEngine.pause(); } catch {}
  }, []);

  const togglePlaybackSynced = useCallback(async () => {
    const has = (projectRef.current?.audioTracks?.length ?? 0) > 0;
    if (has) {
      if (audioEngine.getState().isPlaying) await stopAudioPlayback();
      else await startAudioPlayback();
      return;
    }
    if (playingRef.current) stopPlayback(); else startPlayback();
  }, [startAudioPlayback, startPlayback, stopAudioPlayback, stopPlayback]);

  const onSeekFrame = useCallback(async (frameIndex: number) => {
    const p = projectRef.current;
    if (!p) return;
    const clamped = Math.max(0, Math.min(frameIndex, p.frames.length - 1));
    setCurrentFrameIndex(clamped);
    const ms = (clamped / Math.max(1, p.fps)) * 1000;
    setAudioClockMs(ms);
    try { await audioEngine.seekProjectMs(ms); } catch {}
  }, [setAudioClockMs, setCurrentFrameIndex]);

  const handleImportAudio = useCallback(async () => {
    const p = projectRef.current;
    if (!p) return;
    if ((p.audioTracks?.length ?? 0) >= 4) { setExportError('Max 4 audio tracks allowed.'); setShowMenu(true); return; }
    try {
      const track = await importAudioToProject(p, 'bgm');
      if (!track) return;
      addAudioTrack(track);
      setActiveAudioTrack(track.id);
      await doSave('auto');
    } catch (e) {
      console.warn('[audio] import failed', e);
      setExportError(e instanceof Error ? e.message : 'Audio import failed.');
      setShowMenu(true);
    }
  }, [addAudioTrack, doSave, setActiveAudioTrack]);

  const handleRecordVoice = useCallback(async () => {
    const p = projectRef.current;
    if (!p) return;
    if (!recorderRef.current) recorderRef.current = new VoiceRecorder();
    const rec = recorderRef.current;
    try {
      if (!rec.isRecording()) {
        if ((p.audioTracks?.length ?? 0) >= 4) { setExportError('Max 4 audio tracks allowed.'); setShowMenu(true); return; }
        await stopAudioPlayback();
        stopPlayback();
        await rec.start();
        setIsRecording(true);
      } else {
        const result = await rec.stop();
        setIsRecording(false);
        const track = await persistRecordedVoice(p, result.uri, result.durationMs, useEditorStore.getState().currentFrameIndex);
        addAudioTrack(track);
        setActiveAudioTrack(track.id);
        await doSave('auto');
      }
    } catch (e) {
      setIsRecording(false);
      console.warn('[audio] record failed', e);
      setExportError(e instanceof Error ? e.message : 'Voice recording failed.');
      setShowMenu(true);
    }
  }, [addAudioTrack, doSave, setActiveAudioTrack, stopAudioPlayback, stopPlayback]);

  const handleDeleteAudioTrack = useCallback(async (id: string) => {
    const p = projectRef.current;
    const t = p?.audioTracks?.find((x) => x.id === id);
    if (t) await deleteAudioTrackFile(t);
    removeAudioTrack(id);
    if (activeAudioTrackId === id) setActiveAudioTrack(null);
    await doSave('auto');
  }, [activeAudioTrackId, doSave, removeAudioTrack, setActiveAudioTrack]);

  const handleToggleMute = useCallback((id: string) => {
    const t = projectRef.current?.audioTracks?.find((x) => x.id === id);
    if (!t) return;
    updateAudioTrack(id, { muted: !t.muted });
    void audioEngine.applyTrackVolumes((projectRef.current?.audioTracks ?? []).map((x) => x.id === id ? { ...x, muted: !t.muted } : x));
  }, [updateAudioTrack]);
  const handleToggleSolo = useCallback((id: string) => {
    const t = projectRef.current?.audioTracks?.find((x: AudioTrack) => x.id === id) as AudioTrack | undefined;
    if (!t) return;
    updateAudioTrack(id, { solo: !t.solo });
  }, [updateAudioTrack]);
  const handleVolume = useCallback((id: string, delta: number) => {
    const t = projectRef.current?.audioTracks?.find((x) => x.id === id);
    if (!t) return;
    updateAudioTrack(id, { volume: Math.max(0, Math.min(1, (t.volume ?? 1) + delta)) });
  }, [updateAudioTrack]);
  const handleNudge = useCallback((id: string, deltaFrames: number) => {
    const t = projectRef.current?.audioTracks?.find((x) => x.id === id);
    if (!t) return;
    const startFrame = Math.max(0, (t.startFrame || 0) + deltaFrames);
    const durFrames = Math.max(1, (t.endFrame || startFrame + 1) - (t.startFrame || 0));
    updateAudioTrack(id, { startFrame, endFrame: startFrame + durFrames });
  }, [updateAudioTrack]);

  const scheduleSave = useCallback((ms = 800) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => { void doSave('auto'); }, ms);
  }, [doSave]);

  const handleStrokeEnd = useCallback((stroke: Stroke) => {
    if (playingRef.current) return;
    const layerId = useEditorStore.getState().activeLayerId;
    if (!layerId) { useEditorStore.getState().commitStroke(stroke); }
    else { commitStrokeToLayer(layerId, stroke); }
    // Phase 2: save on stroke end (debounced)
    scheduleSave(800);
  }, [commitStrokeToLayer, scheduleSave]);

  const handleBack = useCallback(async () => { stopPlayback(); await stopAudioPlayback(); await doSave('exit'); navigation.goBack(); }, [doSave, navigation, stopPlayback, stopAudioPlayback]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { void handleBack(); return true; });
    return () => sub.remove();
  }, [handleBack]);

  const runExport = useCallback(async (kind: 'mp4' | 'gif' | 'png') => {
    const p = projectRef.current;
    if (!p || exporting) return;
    stopPlayback();
    setExportModalOpen(true); setExporting(true); setExportError(null); setExportResultMsg(null);
    setExportProgress({ phase: 'render', message: 'Export shuru ho raha hai…', done: 0, total: p.frames.length, ratio: 0 });
    try {
      const onProgress = (pr: ExportProgress) => setExportProgress(pr);
      const res = kind === 'mp4' ? await exportMP4(p, onProgress) : kind === 'gif' ? await exportGIF(p, onProgress) : await exportPNGSequence(p, onProgress);
      if (!res.ok) setExportError(res.error ?? 'Export fail ho gaya.');
      else { const where = res.destination === 'downloads' ? 'Downloads' : res.destination === 'share' ? 'Share sheet' : 'App storage'; setExportResultMsg(`${res.filename ?? 'File'} ready (${where}).`); }
    } catch (e) { setExportError(e instanceof Error ? e.message : String(e)); }
    finally { setExporting(false); }
  }, [exporting, stopPlayback]);

  const onToolChange = useCallback((tool: StrokeTool) => setActiveTool(tool), [setActiveTool]);

  const setFps = useCallback((fps: 12 | 24) => {
    const p = projectRef.current; if (!p) return;
    setProject({ ...p, fps, updatedAt: Date.now() });
    useEditorStore.setState({ dirty: true });
  }, [setProject]);

  const timeSec = project ? (currentFrameIndex / Math.max(1, project.fps)) : 0;
  const activeToolSafe: StrokeTool = (activeTool === 'brush' || activeTool === 'eraser' || activeTool === 'line' || activeTool === 'rect' || activeTool === 'circle') ? activeTool : 'brush';
  const statusText = saving ? 'Saving…' : dirty ? 'Unsaved' : '';

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 6, borderBottomColor: theme.border, backgroundColor: theme.panel }]}>
        <Pressable onPress={handleBack} hitSlop={8} style={({ pressed }) => [styles.iconBtn, { borderColor: theme.border, backgroundColor: theme.panelAlt, opacity: pressed ? 0.7 : 1 }]} accessibilityLabel="Back">
          <MaterialCommunityIcons name="arrow-left" size={20} color={theme.text} />
        </Pressable>
        <View style={styles.topDivider} />
        <Pressable onPress={undo} disabled={!canUndo} style={({ pressed }) => [styles.iconBtn, { borderColor: theme.border, backgroundColor: theme.panelAlt, opacity: !canUndo ? 0.35 : pressed ? 0.7 : 1 }]} accessibilityLabel="Undo">
          <MaterialCommunityIcons name="undo" size={20} color={theme.text} />
        </Pressable>
        <Pressable onPress={redo} disabled={!canRedo} style={({ pressed }) => [styles.iconBtn, { borderColor: theme.border, backgroundColor: theme.panelAlt, opacity: !canRedo ? 0.35 : pressed ? 0.7 : 1 }]} accessibilityLabel="Redo">
          <MaterialCommunityIcons name="redo" size={20} color={theme.text} />
        </Pressable>
        <Pressable onPress={toggleOnionSkin} style={({ pressed }) => [styles.iconBtn, { borderColor: onionSkinEnabled ? theme.accent : theme.border, backgroundColor: onionSkinEnabled ? theme.accentSoft : theme.panelAlt, opacity: pressed ? 0.7 : 1 }]} accessibilityLabel="Onion Skin">
          <MaterialCommunityIcons name="circle-multiple-outline" size={20} color={onionSkinEnabled ? theme.accent : theme.text} />
        </Pressable>
        <Pressable onPress={() => setStabilizerOn((v) => !v)} style={({ pressed }) => [styles.iconBtn, { borderColor: stabilizerOn ? theme.accent : theme.border, backgroundColor: stabilizerOn ? theme.accentSoft : theme.panelAlt, opacity: pressed ? 0.7 : 1 }]} accessibilityLabel="Stabilizer">
          <MaterialCommunityIcons name="gesture" size={20} color={stabilizerOn ? theme.accent : theme.text} />
        </Pressable>
        <Pressable onPress={() => setShowLayers((v) => !v)} style={({ pressed }) => [styles.iconBtn, { borderColor: showLayers ? theme.accent : theme.border, backgroundColor: showLayers ? theme.accentSoft : theme.panelAlt, opacity: pressed ? 0.7 : 1 }]} accessibilityLabel="Layers">
          <MaterialCommunityIcons name="layers-outline" size={20} color={showLayers ? theme.accent : theme.text} />
        </Pressable>
        <Pressable onPress={() => { void handleImportAudio(); }} style={({ pressed }) => [styles.iconBtn, { borderColor: theme.border, backgroundColor: theme.panelAlt, opacity: pressed ? 0.7 : 1 }]} accessibilityLabel="Import audio">
          <MaterialCommunityIcons name="music-note-plus" size={20} color={theme.text} />
        </Pressable>
        <Pressable onPress={() => setAudioPanelOpen(true)} style={({ pressed }) => [styles.iconBtn, { borderColor: audioPanelOpen ? theme.accent : theme.border, backgroundColor: audioPanelOpen ? theme.accentSoft : theme.panelAlt, opacity: pressed ? 0.7 : 1 }]} accessibilityLabel="Audio tracks">
          <MaterialCommunityIcons name="waveform" size={20} color={audioPanelOpen ? theme.accent : theme.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        {statusText ? <Text style={[styles.statusText, { color: theme.textFaint }]}>{statusText}</Text> : null}
        <Pressable onPress={() => setShowMenu(true)} style={({ pressed }) => [styles.iconBtn, { borderColor: theme.border, backgroundColor: theme.panelAlt, opacity: pressed ? 0.7 : 1 }]} accessibilityLabel="Menu">
          <MaterialCommunityIcons name="dots-horizontal" size={20} color={theme.text} />
        </Pressable>
      </View>

      {/* Time / Progress */}
      <View style={[styles.timeBar, { backgroundColor: theme.panelAlt, borderBottomColor: theme.border }]}>
        <Text style={[styles.timeText, { color: theme.text }]}>{fmtTime(timeSec)}</Text>
        <Text style={[styles.timeSub, { color: theme.textDim }]}>
          {project ? `Frame ${currentFrameIndex + 1}/${project.frames.length} · ${project.fps} FPS${project.audioTracks?.length ? ` · ${project.audioTracks.length} audio` : ''}` : ''}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={theme.accent} /><Text style={[styles.centerText, { color: theme.textDim }]}>Project load ho raha hai…</Text></View>
      ) : missing || !project ? (
        <View style={styles.center}>
          <MaterialCommunityIcons name="file-alert-outline" size={44} color={theme.textFaint} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Project load nahi ho paya</Text>
          <Pressable onPress={() => navigation.goBack()} style={[styles.primaryBtn, { backgroundColor: theme.accent }]}><Text style={[styles.primaryBtnText, { color: theme.onAccent }]}>Home par jayein</Text></Pressable>
        </View>
      ) : (
        <View style={styles.body}>
          <View style={styles.workspace}>
            {/* Left HSV / color panel */}
            {showColorPanel && (
              <View style={[styles.sidePanel, { backgroundColor: theme.panel, borderRightColor: theme.border }]}>
                <Text style={[styles.sidePanelTitle, { color: theme.text }]}>Color</Text>
                <View style={[styles.colorPreviewBig, { backgroundColor: activeColor, borderColor: theme.border }]} />
                <Text style={[styles.sideLabel, { color: theme.textDim }]}>Quick</Text>
                <View style={styles.swatchGrid}>
                  {QUICK_COLORS.map((c) => (
                    <Pressable key={c} onPress={() => setActiveColor(c)} style={[styles.swatch, { backgroundColor: c, borderColor: activeColor.toLowerCase() === c.toLowerCase() ? theme.accent : theme.border, borderWidth: activeColor.toLowerCase() === c.toLowerCase() ? 2 : StyleSheet.hairlineWidth }]} />
                  ))}
                </View>
                <Text style={[styles.sideLabel, { color: theme.textDim }]}>Brush / Snap</Text>
                <Text style={[styles.sideValue, { color: theme.text }]}>{brushSize.toFixed(0)}</Text>
                <Text style={[styles.sideLabel, { color: theme.textDim }]}>Correction</Text>
                <Text style={[styles.sideValue, { color: theme.text }]}>{Math.round(opacity * 100)}</Text>
                <Text style={[styles.sideLabel, { color: theme.textDim }]}>Stabilize</Text>
                <Text style={[styles.sideValue, { color: theme.text }]}>0</Text>
              </View>
            )}

            {/* Canvas */}
            <View style={[styles.canvasArea, { backgroundColor: theme.canvasBackdrop }]}>
              <DrawingCanvas
                width={project.width}
                height={project.height}
                frame={frame}
                prevFrames={prevFrames}
                nextFrame={nextFrame}
                onionSkinEnabled={onionSkinEnabled}
                activeTool={activeToolSafe}
                activeColor={activeColor}
                brushSize={brushSize}
                opacity={opacity}
                onStrokeEnd={handleStrokeEnd}
                activeLayerId={activeLayerId}
                backgroundColor={theme.paper}
              />
            </View>

            {showLayers && (
              <LayerPanel
                theme={theme}
                layers={layers}
                activeLayerId={activeLayerId}
                onSelectLayer={setActiveLayerId}
                onAddLayer={addLayer}
                onDeleteLayer={deleteLayer}
                onToggleVisible={toggleLayerVisible}
                onToggleLocked={toggleLayerLocked}
                onMoveLayer={moveLayer}
              />
            )}
          </View>

          {/* Size / Opacity sliders */}
          <View style={[styles.slidersRow, { backgroundColor: theme.panel, borderTopColor: theme.border }]}>
            <View style={styles.sliderBlock}>
              <Text style={[styles.sliderLabel, { color: theme.textDim }]}>Size</Text>
              <Pressable onPress={() => setBrushSize(Math.max(1, brushSize - 1))} style={[styles.pmBtn, { borderColor: theme.border }]}><Text style={{ color: theme.text }}>-</Text></Pressable>
              <Slider style={styles.slider} minimumValue={1} maximumValue={60} step={1} value={brushSize} onValueChange={setBrushSize} minimumTrackTintColor={theme.accent} maximumTrackTintColor={theme.border} thumbTintColor={theme.accent} />
              <Pressable onPress={() => setBrushSize(Math.min(80, brushSize + 1))} style={[styles.pmBtn, { borderColor: theme.border }]}><Text style={{ color: theme.text }}>+</Text></Pressable>
              <Text style={[styles.sliderValue, { color: theme.text }]}>{brushSize.toFixed(1)}</Text>
            </View>
            <View style={styles.sliderBlock}>
              <Text style={[styles.sliderLabel, { color: theme.textDim }]}>Opacity</Text>
              <Pressable onPress={() => setOpacity(Math.max(0.05, +(opacity - 0.05).toFixed(2)))} style={[styles.pmBtn, { borderColor: theme.border }]}><Text style={{ color: theme.text }}>-</Text></Pressable>
              <Slider style={styles.slider} minimumValue={0.05} maximumValue={1} step={0.05} value={opacity} onValueChange={setOpacity} minimumTrackTintColor={theme.accent} maximumTrackTintColor={theme.border} thumbTintColor={theme.accent} />
              <Pressable onPress={() => setOpacity(Math.min(1, +(opacity + 0.05).toFixed(2)))} style={[styles.pmBtn, { borderColor: theme.border }]}><Text style={{ color: theme.text }}>+</Text></Pressable>
              <Text style={[styles.sliderValue, { color: theme.text }]}>{Math.round(opacity * 100)}</Text>
            </View>
          </View>

          {/* Dock */}
          <View style={[styles.dock, { backgroundColor: theme.panel, borderTopColor: theme.border }]}>
            <Pressable onPress={() => { /* rotate placeholder */ }} style={styles.dockItem} accessibilityLabel="Rotate">
              <MaterialCommunityIcons name="rotate-right" size={22} color={theme.textDim} />
            </Pressable>
            <Pressable onPress={() => onToolChange('brush')} style={styles.dockItem} accessibilityLabel="Brush">
              <MaterialCommunityIcons name="brush" size={22} color={activeToolSafe === 'brush' ? theme.accent : theme.textDim} />
              <Text style={[styles.dockLabel, { color: activeToolSafe === 'brush' ? theme.accent : theme.textDim }]}>Brush</Text>
            </Pressable>
            <Pressable onPress={() => onToolChange('eraser')} style={styles.dockItem} accessibilityLabel="Eraser">
              <MaterialCommunityIcons name="eraser" size={22} color={activeToolSafe === 'eraser' ? theme.accent : theme.textDim} />
              <Text style={[styles.dockLabel, { color: activeToolSafe === 'eraser' ? theme.accent : theme.textDim }]}>Eraser</Text>
            </Pressable>
            <Pressable onPress={() => setShowColorPanel((v) => !v)} style={styles.dockItem} accessibilityLabel="Color/Size">
              <View style={[styles.sizeDot, { backgroundColor: activeColor, borderColor: theme.border }]} />
              <Text style={[styles.dockLabel, { color: theme.textDim }]}>{Math.round(brushSize)}</Text>
            </Pressable>
            <Pressable onPress={() => setShowColorPanel((v) => !v)} style={styles.dockItem} accessibilityLabel="Color panel">
              <MaterialCommunityIcons name="palette" size={22} color={showColorPanel ? theme.accent : theme.textDim} />
              <Text style={[styles.dockLabel, { color: showColorPanel ? theme.accent : theme.textDim }]}>Color</Text>
            </Pressable>
            <Pressable onPress={() => setShowLayers((v) => !v)} style={styles.dockItem} accessibilityLabel="Layers">
              <MaterialCommunityIcons name="layers-outline" size={22} color={showLayers ? theme.accent : theme.textDim} />
              <Text style={[styles.dockLabel, { color: showLayers ? theme.accent : theme.textDim }]}>Layers</Text>
            </Pressable>
            <Pressable onPress={() => setShowToolRow((v) => !v)} style={styles.dockItem} accessibilityLabel="Tools">
              <MaterialCommunityIcons name="draw" size={22} color={showToolRow ? theme.accent : theme.textDim} />
              <Text style={[styles.dockLabel, { color: showToolRow ? theme.accent : theme.textDim }]}>Tool</Text>
            </Pressable>
            <Pressable onPress={() => setShowTimeline((v) => !v)} style={styles.dockItem} accessibilityLabel="Frames">
              <MaterialCommunityIcons name="filmstrip" size={22} color={showTimeline ? theme.accent : theme.textDim} />
              <Text style={[styles.dockLabel, { color: showTimeline ? theme.accent : theme.textDim }]}>Frames</Text>
            </Pressable>
          </View>

          {showToolRow && (
            <View style={[styles.toolRow, { backgroundColor: theme.panel, borderTopColor: theme.border }]}>
              {(['brush','eraser','eyedropper','bucket','lasso','line','rect','circle'] as const).map((tool) => {
                const active = activeTool === tool;
                const iconMap: Record<string, string> = { brush:'brush', eraser:'eraser', eyedropper:'eyedropper', bucket:'format-color-fill', lasso:'lasso', line:'vector-line', rect:'rectangle-outline', circle:'circle-outline' };
                return (
                  <Pressable key={tool} onPress={() => setActiveTool(tool as any)} style={[styles.toolChip, { backgroundColor: active ? theme.accentSoft : theme.panelAlt, borderColor: active ? theme.accent : theme.border }]}>
                    <MaterialCommunityIcons name={iconMap[tool] as any} size={18} color={active ? theme.accent : theme.text} />
                    <Text style={[styles.toolChipText, { color: active ? theme.accent : theme.textDim }]}>{tool}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Timeline */}
          {showTimeline && (
            <View style={[styles.timeline, { backgroundColor: theme.panelAlt, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 8) }]}>
              <View style={styles.timelineTop}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.framesRow}>
                  {project.frames.map((fr, idx) => {
                    const active = idx === currentFrameIndex;
                    return (
                      <Pressable key={fr.id} onPress={() => { stopPlayback(); void stopAudioPlayback(); void onSeekFrame(idx); }}
                        style={[styles.frameThumb, { backgroundColor: active ? theme.accentSoft : theme.panel, borderColor: active ? theme.accent : theme.border }]}>
                        <Text style={[styles.frameNum, { color: active ? theme.accent : theme.textDim }]}>{idx + 1}</Text>
                      </Pressable>
                    );
                  })}
                  <Pressable onPress={() => { stopPlayback(); void stopAudioPlayback(); addFrame(); }} style={[styles.frameThumb, styles.frameAdd, { borderColor: theme.border, backgroundColor: theme.panel }]}>
                    <MaterialCommunityIcons name="plus" size={18} color={theme.textDim} />
                  </Pressable>
                </ScrollView>
              </View>
              <View style={styles.timelineControls}>
                <Pressable onPress={() => { void togglePlaybackSynced(); }} style={[styles.playBtn, { backgroundColor: theme.accent }]} accessibilityLabel="Play/Pause">
                  <MaterialCommunityIcons name={(isPlaying || isAudioPlaying) ? 'pause' : 'play'} size={18} color={theme.onAccent} />
                  <Text style={[styles.playText, { color: theme.onAccent }]}>{(isPlaying || isAudioPlaying) ? 'Pause' : 'Play'}</Text>
                </Pressable>
                <Pressable onPress={() => { stopPlayback(); void stopAudioPlayback(); duplicateFrame(); }} style={[styles.tlBtn, { borderColor: theme.border }]}><MaterialCommunityIcons name="content-duplicate" size={16} color={theme.textDim} /></Pressable>
                <Pressable onPress={() => { stopPlayback(); void stopAudioPlayback(); deleteFrame(); }} style={[styles.tlBtn, { borderColor: theme.border }]}><MaterialCommunityIcons name="trash-can-outline" size={16} color={theme.textDim} /></Pressable>
                <View style={{ flex: 1 }} />
                <Text style={[styles.fpsLabel, { color: theme.textDim }]}>FPS</Text>
                <Pressable onPress={() => setFps(12)} style={[styles.fpsChip, { backgroundColor: project.fps === 12 ? theme.accent : theme.panel, borderColor: project.fps === 12 ? theme.accent : theme.border }]}><Text style={{ color: project.fps === 12 ? theme.onAccent : theme.textDim, fontWeight: '800', fontSize: 11 }}>12</Text></Pressable>
                <Pressable onPress={() => setFps(24)} style={[styles.fpsChip, { backgroundColor: project.fps === 24 ? theme.accent : theme.panel, borderColor: project.fps === 24 ? theme.accent : theme.border }]}><Text style={{ color: project.fps === 24 ? theme.onAccent : theme.textDim, fontWeight: '800', fontSize: 11 }}>24</Text></Pressable>
                <View style={[styles.onionBadge, { backgroundColor: onionSkinEnabled ? 'rgba(255,59,48,0.15)' : theme.panel, borderColor: onionSkinEnabled ? '#FF3B30' : theme.border }]}>
                  <View style={[styles.onionDot, { backgroundColor: onionSkinEnabled ? '#FF3B30' : theme.textFaint }]} />
                  <Text style={{ color: onionSkinEnabled ? '#FF3B30' : theme.textDim, fontSize: 10, fontWeight: '800' }}>Onion</Text>
                </View>
              </View>
            </View>
          )}

          {showTimeline && (
            <AudioTimeline
              theme={theme}
              tracks={project.audioTracks ?? []}
              fps={project.fps}
              frameCount={project.frames.length}
              currentFrameIndex={currentFrameIndex}
              activeTrackId={activeAudioTrackId}
              onSelectTrack={(id) => setActiveAudioTrack(id)}
              onSeekFrame={(f) => { void onSeekFrame(f); }}
              onToggleMute={handleToggleMute}
              onToggleSolo={handleToggleSolo}
            />
          )}
        </View>
      )}

      <ColorPicker
        visible={showColorPicker}
        theme={theme}
        color={activeColor}
        opacity={opacity}
        onChange={(c, o) => { setActiveColor(c); setOpacity(o); }}
        onClose={() => setShowColorPicker(false)}
      />

      <AudioTrackPanel
        visible={audioPanelOpen}
        onClose={() => setAudioPanelOpen(false)}
        theme={theme}
        tracks={project?.audioTracks ?? []}
        activeTrackId={activeAudioTrackId}
        onSelect={(id) => setActiveAudioTrack(id)}
        onImport={() => { void handleImportAudio(); }}
        onRecord={() => { void handleRecordVoice(); }}
        onDelete={(id) => { void handleDeleteAudioTrack(id); }}
        onToggleMute={handleToggleMute}
        onToggleSolo={handleToggleSolo}
        onVolume={handleVolume}
        onNudge={handleNudge}
      />

      {/* Menu / Import / Export modal */}
      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowMenu(false)}>
          <Pressable style={[styles.menuCard, { backgroundColor: theme.panel, borderColor: theme.border }]} onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Menu</Text>
            <Pressable style={styles.menuRow} onPress={() => { setShowMenu(false); void doSave('manual'); }}>
              <MaterialCommunityIcons name="content-save-outline" size={20} color={theme.text} />
              <Text style={[styles.menuText, { color: theme.text }]}>Save now</Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => { setShowMenu(false); setExportModalOpen(true); }}>
              <MaterialCommunityIcons name="export-variant" size={20} color={theme.text} />
              <Text style={[styles.menuText, { color: theme.text }]}>Export (MP4 / GIF / PNG)</Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => { setShowMenu(false); setShowMenu(false); }}>
              <MaterialCommunityIcons name="import" size={20} color={theme.textDim} />
              <Text style={[styles.menuText, { color: theme.textDim }]}>Import image (coming soon)</Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => { setShowMenu(false); setShowTimeline((v) => !v); }}>
              <MaterialCommunityIcons name="filmstrip" size={20} color={theme.text} />
              <Text style={[styles.menuText, { color: theme.text }]}>{showTimeline ? 'Hide timeline' : 'Show timeline'}</Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => { setShowMenu(false); void handleImportAudio(); }}>
              <MaterialCommunityIcons name="music-note-plus" size={20} color={theme.text} />
              <Text style={[styles.menuText, { color: theme.text }]}>Import audio (MP3/WAV/M4A)</Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => { setShowMenu(false); void handleRecordVoice(); }}>
              <MaterialCommunityIcons name={isRecording ? 'stop-circle-outline' : 'microphone'} size={20} color={isRecording ? theme.danger : theme.text} />
              <Text style={[styles.menuText, { color: isRecording ? theme.danger : theme.text }]}>{isRecording ? 'Stop voice recording' : 'Record voiceover'}</Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => { setShowMenu(false); setAudioPanelOpen(true); }}>
              <MaterialCommunityIcons name="waveform" size={20} color={theme.text} />
              <Text style={[styles.menuText, { color: theme.text }]}>Audio tracks ({project?.audioTracks?.length ?? 0})</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={exportModalOpen} transparent animationType="fade" onRequestClose={() => { if (!exporting) setExportModalOpen(false); }}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.panel, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Export</Text>
            <Text style={[styles.modalSub, { color: theme.textDim }]}>{project ? `${project.name} · ${project.frames.length} frames · ${project.fps} FPS` : ''}</Text>
            {exportProgress ? (
              <View style={styles.progressBlock}>
                <View style={[styles.progressTrack, { backgroundColor: theme.panelAlt, borderColor: theme.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: theme.accent, width: `${Math.round((exportProgress.ratio || 0) * 100)}%` }]} />
                </View>
                <Text style={[styles.progressText, { color: theme.textDim }]}>{exportProgress.message} ({Math.round((exportProgress.ratio || 0) * 100)}%)</Text>
              </View>
            ) : null}
            {exportError ? <Text style={[styles.errorText, { color: theme.danger }]}>{exportError}</Text> : null}
            {exportResultMsg ? <Text style={[styles.successText, { color: theme.success }]}>{exportResultMsg}</Text> : null}
            <View style={styles.exportActions}>
              <Pressable disabled={exporting || !project} onPress={() => void runExport('mp4')} style={({ pressed }) => [styles.exportBtn, { backgroundColor: theme.accent, opacity: (exporting || !project) ? 0.5 : pressed ? 0.85 : 1 }]}><Text style={[styles.exportBtnText, { color: theme.onAccent }]}>MP4</Text></Pressable>
              <Pressable disabled={exporting || !project} onPress={() => void runExport('gif')} style={({ pressed }) => [styles.exportBtn, { backgroundColor: theme.panelAlt, borderColor: theme.border, borderWidth: StyleSheet.hairlineWidth, opacity: (exporting || !project) ? 0.5 : pressed ? 0.85 : 1 }]}><Text style={[styles.exportBtnText, { color: theme.text }]}>GIF</Text></Pressable>
              <Pressable disabled={exporting || !project} onPress={() => void runExport('png')} style={({ pressed }) => [styles.exportBtn, { backgroundColor: theme.panelAlt, borderColor: theme.border, borderWidth: StyleSheet.hairlineWidth, opacity: (exporting || !project) ? 0.5 : pressed ? 0.85 : 1 }]}><Text style={[styles.exportBtnText, { color: theme.text }]}>PNG ZIP</Text></Pressable>
            </View>
            <View style={styles.modalFooter}>
              <Pressable disabled={exporting} onPress={() => { setExportModalOpen(false); setExportError(null); setExportResultMsg(null); setExportProgress(null); }} style={({ pressed }) => [styles.closeBtn, { opacity: exporting ? 0.4 : pressed ? 0.7 : 1 }]}>
                <Text style={[styles.closeBtnText, { color: theme.textDim }]}>{exporting ? 'Please wait…' : 'Close'}</Text>
              </Pressable>
            </View>
            <Text style={[styles.modalNote, { color: theme.textFaint }]}>MP4/GIF needs ffmpeg-kit-react-native (native dev build). PNG ZIP works without it.</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  iconBtn: { width: 38, height: 38, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  toolRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  toolChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  toolChipText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  topDivider: { width: 1, height: 20, backgroundColor: 'transparent' },
  statusText: { fontSize: 10, fontWeight: '700', marginRight: 4 },
  timeBar: { paddingHorizontal: 14, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 10 },
  timeText: { fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timeSub: { fontSize: 11, fontWeight: '600' },
  body: { flex: 1 },
  workspace: { flex: 1, flexDirection: 'row', minHeight: 0 },
  canvasArea: { flex: 1, minWidth: 0 },
  sidePanel: { width: 110, borderRightWidth: StyleSheet.hairlineWidth, padding: 10, gap: 8 },
  sidePanelTitle: { fontSize: 13, fontWeight: '900' },
  colorPreviewBig: { width: '100%', height: 44, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth },
  sideLabel: { fontSize: 10, fontWeight: '700', marginTop: 2 },
  sideValue: { fontSize: 16, fontWeight: '900' },
  swatchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  swatch: { width: 20, height: 20, borderRadius: 10 },
  slidersRow: { paddingHorizontal: 10, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, gap: 4 },
  sliderBlock: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sliderLabel: { width: 46, fontSize: 11, fontWeight: '700' },
  slider: { flex: 1, height: 28 },
  sliderValue: { width: 40, textAlign: 'right', fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pmBtn: { width: 24, height: 24, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  dock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  dockItem: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 44 },
  dockLabel: { fontSize: 9, fontWeight: '700' },
  sizeDot: { width: 22, height: 22, borderRadius: 11, borderWidth: StyleSheet.hairlineWidth },
  timeline: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, paddingHorizontal: 10, gap: 8 },
  timelineTop: { flexDirection: 'row', alignItems: 'center' },
  framesRow: { gap: 8, paddingRight: 10, alignItems: 'center' },
  frameThumb: { width: 44, height: 56, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  frameAdd: { borderStyle: 'dashed' },
  frameNum: { fontSize: 12, fontWeight: '800' },
  timelineControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  playBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  playText: { fontSize: 12, fontWeight: '800' },
  tlBtn: { width: 32, height: 32, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  fpsLabel: { fontSize: 11, fontWeight: '700' },
  fpsChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
  onionBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
  onionDot: { width: 8, height: 8, borderRadius: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24 },
  centerText: { fontSize: 13, fontWeight: '600' },
  emptyTitle: { fontSize: 18, fontWeight: '900', textAlign: 'center' },
  primaryBtn: { marginTop: 8, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12 },
  primaryBtnText: { fontSize: 14, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 420, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 10 },
  menuCard: { width: '100%', maxWidth: 360, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 6 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  menuText: { fontSize: 14, fontWeight: '700' },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  modalSub: { fontSize: 12, fontWeight: '600' },
  progressBlock: { gap: 6, marginTop: 4 },
  progressTrack: { height: 10, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 6 },
  progressText: { fontSize: 11, fontWeight: '600' },
  errorText: { fontSize: 12, fontWeight: '600' },
  successText: { fontSize: 12, fontWeight: '700' },
  exportActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  exportBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  exportBtnText: { fontSize: 13, fontWeight: '800' },
  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end' },
  closeBtn: { paddingVertical: 8, paddingHorizontal: 6 },
  closeBtnText: { fontSize: 13, fontWeight: '700' },
  modalNote: { fontSize: 10, lineHeight: 14 },
});
