import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import TimelineBar, { Frame, Pt, Stroke } from './TimelineBar';

type Tool = 'brush' | 'eraser';
const BG = '#2E2E2E', WORK = '#3A3A3A', PANEL = '#333333', LINE = '#4A4A4A', ACCENT = '#4DA3FF';
const uid = () => Math.random().toString(36).slice(2, 9);
const toPath = (pts: Pt[]) => pts.reduce((d, p, i) => d + `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)} `, '');
const mkFrame = (strokes: Stroke[] = []): Frame => ({ id: uid(), strokes });

export default function CanvasEditor() {
  const [tool, setTool] = useState<Tool>('brush');
  const [brushSize, setBrushSize] = useState(10);
  const [opacity, setOpacity] = useState(90);
  const [hue, setHue] = useState(210);
  const [sat, setSat] = useState(70);
  const [onion, setOnion] = useState(false);
  const [showPanel, setShowPanel] = useState(true);
  const [frames, setFrames] = useState<Frame[]>([mkFrame()]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const [redo, setRedo] = useState<Stroke[]>([]);
  const [draft, setDraft] = useState<Pt[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [fps, setFps] = useState<12 | 24>(12);
  const [isPlaying, setIsPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const color = useMemo(() => `hsl(${hue}, ${sat}%, 45%)`, [hue, sat]);
  const frame = frames[currentFrameIndex] ?? frames[0];
  const strokes = frame?.strokes ?? [];
  const prevStrokes = frames[currentFrameIndex - 1]?.strokes ?? [];
  const nextStrokes = frames[currentFrameIndex + 1]?.strokes ?? [];

  const setCurrentStrokes = (updater: (s: Stroke[]) => Stroke[]) => {
    setFrames((prev) => prev.map((f, i) => (i === currentFrameIndex ? { ...f, strokes: updater(f.strokes) } : f)));
  };

  const commit = (pts: Pt[]) => {
    if (pts.length < 2 || isPlaying) return;
    setCurrentStrokes((s) => [...s, { points: pts, color, size: brushSize, opacity: opacity / 100, erase: tool === 'eraser' }]);
    setRedo([]);
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !isPlaying,
        onMoveShouldSetPanResponder: () => !isPlaying,
        onPanResponderGrant: (e) => setDraft([{ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }]),
        onPanResponderMove: (e) => setDraft((p) => [...p, { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }]),
        onPanResponderRelease: () => setDraft((p) => { commit(p); return []; }),
      }),
    [tool, brushSize, opacity, color, isPlaying, currentFrameIndex, frames],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
  };

  const undo = () => setCurrentStrokes((s) => { if (!s.length) return s; const last = s[s.length - 1]; setRedo((r) => [last, ...r]); return s.slice(0, -1); });
  const redoOne = () => setRedo((r) => { if (!r.length) return r; const [first, ...rest] = r; setCurrentStrokes((s) => [...s, first]); return rest; });

  const addFrame = () => { setFrames((f) => { const n = [...f]; n.splice(currentFrameIndex + 1, 0, mkFrame()); return n; }); setCurrentFrameIndex((i) => i + 1); setRedo([]); };
  const duplicateFrame = (index: number) => { setFrames((f) => { const copy = { id: uid(), strokes: f[index].strokes.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) })) }; const n = [...f]; n.splice(index + 1, 0, copy); return n; }); setCurrentFrameIndex(index + 1); };
  const deleteFrame = (index: number) => { if (frames.length <= 1) return; setFrames((f) => f.filter((_, i) => i !== index)); setCurrentFrameIndex((i) => Math.max(0, Math.min(i, frames.length - 2))); };

  useEffect(() => {
    if (!isPlaying) { if (timerRef.current) clearInterval(timerRef.current); timerRef.current = null; return; }
    timerRef.current = setInterval(() => {
      setCurrentFrameIndex((i) => (i + 1) % Math.max(1, frames.length));
    }, 1000 / fps);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isPlaying, fps, frames.length]);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn}><MaterialCommunityIcons name="arrow-left" size={22} color="#fff" /></Pressable>
        <Pressable style={styles.iconBtn} onPress={undo}><MaterialCommunityIcons name="undo-variant" size={22} color="#fff" /></Pressable>
        <Pressable style={styles.iconBtn} onPress={redoOne}><MaterialCommunityIcons name="redo-variant" size={22} color="#fff" /></Pressable>
        <Pressable style={styles.iconBtn} onPress={() => setOnion((v) => !v)}><MaterialCommunityIcons name="circle-multiple-outline" size={22} color={onion ? ACCENT : '#fff'} /></Pressable>
        <View style={{ flex: 1 }} />
        <Pressable style={styles.iconBtn}><MaterialCommunityIcons name="dots-horizontal" size={24} color="#fff" /></Pressable>
      </View>

      <View style={styles.workspace}>
        {showPanel && (
          <View style={styles.leftPanel}>
            <Text style={styles.panelTitle}>HSV</Text>
            <View style={styles.barsRow}>
              <Pressable style={styles.bar} onPress={(e) => setHue(Math.round((e.nativeEvent.locationY / 180) * 360))}>
                <View style={styles.barFillHue} />
                <View style={[styles.knob, { top: Math.max(0, Math.min(170, (hue / 360) * 180 - 5)) }]} />
              </Pressable>
              <Pressable style={styles.bar} onPress={(e) => setSat(Math.round(100 - (e.nativeEvent.locationY / 180) * 100))}>
                <View style={[styles.barFillSat, { backgroundColor: `hsl(${hue},100%,50%)` }]} />
                <View style={[styles.knob, { top: Math.max(0, Math.min(170, ((100 - sat) / 100) * 180 - 5)) }]} />
              </Pressable>
            </View>
            <View style={[styles.colorPreview, { backgroundColor: color }]} />
            <Text style={styles.correction}>Correction  0</Text>
            <Text style={styles.stabilizer}>Stabilizer</Text>
          </View>
        )}

        <View style={styles.canvasArea}>
          <View style={styles.canvasFrame} onLayout={onLayout} {...pan.panHandlers}>
            <Svg width={size.w} height={size.h}>
              {onion && prevStrokes.map((s, i) => !s.erase && <Path key={`p${i}`} d={toPath(s.points)} stroke="#FF4D4D" strokeWidth={s.size} strokeOpacity={0.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
              {onion && nextStrokes.map((s, i) => !s.erase && <Path key={`n${i}`} d={toPath(s.points)} stroke="#4DFF88" strokeWidth={s.size} strokeOpacity={0.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
              {strokes.map((s, i) => (
                <Path key={i} d={toPath(s.points)} stroke={s.erase ? '#FFFFFF' : s.color} strokeWidth={s.size} strokeOpacity={s.erase ? 1 : s.opacity} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              ))}
              {draft.length > 1 && <Path d={toPath(draft)} stroke={tool === 'eraser' ? '#FFFFFF' : color} strokeWidth={brushSize} strokeOpacity={tool === 'eraser' ? 1 : opacity / 100} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
            </Svg>
          </View>
        </View>
        <Pressable style={styles.panelToggle} onPress={() => setShowPanel((v) => !v)}>
          <MaterialCommunityIcons name={showPanel ? 'chevron-left' : 'chevron-right'} size={18} color="#fff" />
        </Pressable>
      </View>

      <View style={styles.controls}>
        <View style={styles.sliderRow}>
          <Text style={styles.sliderLabel}>Size</Text>
          <Pressable style={styles.pm} onPress={() => setBrushSize((v) => Math.max(1, +(v - 0.5).toFixed(1)))}><Text style={styles.pmText}>−</Text></Pressable>
          <View style={styles.track}><View style={[styles.trackFill, { width: `${(brushSize / 50) * 100}%` }]} /><View style={[styles.thumb, { left: `${(brushSize / 50) * 100}%` }]} /></View>
          <Pressable style={styles.pm} onPress={() => setBrushSize((v) => Math.min(50, +(v + 0.5).toFixed(1)))}><Text style={styles.pmText}>+</Text></Pressable>
          <Text style={styles.value}>{brushSize.toFixed(1)}</Text>
        </View>
        <View style={styles.sliderRow}>
          <Text style={styles.sliderLabel}>Opacity</Text>
          <Pressable style={styles.pm} onPress={() => setOpacity((v) => Math.max(1, v - 1))}><Text style={styles.pmText}>−</Text></Pressable>
          <View style={[styles.track, styles.checker]}><View style={[styles.opacityFill, { width: `${opacity}%`, backgroundColor: color }]} /><View style={[styles.thumb, { left: `${opacity}%` }]} /></View>
          <Pressable style={styles.pm} onPress={() => setOpacity((v) => Math.min(100, v + 1))}><Text style={styles.pmText}>+</Text></Pressable>
          <Text style={styles.value}>{opacity}</Text>
        </View>
      </View>

      <View style={styles.dock}>
        <DockIcon name="brush" active={tool === 'brush'} onPress={() => setTool('brush')} />
        <DockIcon name="eraser" active={tool === 'eraser'} onPress={() => setTool('eraser')} />
        <Pressable style={styles.dockItem} onPress={() => setShowPanel(true)}><View style={[styles.colorDot, { backgroundColor: '#111' }]}><Text style={styles.dotText}>{Math.round(brushSize)}</Text></View></Pressable>
        <DockIcon name="layers-outline" active={false} onPress={() => {}} />
        <Pressable style={styles.dockItem}><View style={styles.frameBadge}><Text style={styles.frameText}>{currentFrameIndex + 1}</Text></View></Pressable>
        <DockIcon name={isPlaying ? 'pause' : 'play'} active={isPlaying} onPress={() => setIsPlaying((p) => !p)} />
      </View>

      <TimelineBar
        frames={frames}
        currentFrameIndex={currentFrameIndex}
        onSelect={(i) => { setIsPlaying(false); setCurrentFrameIndex(i); }}
        onAdd={addFrame}
        onDuplicate={duplicateFrame}
        onDelete={deleteFrame}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        fps={fps}
        onFpsChange={setFps}
        onionOn={onion}
        onToggleOnion={() => setOnion((v) => !v)}
      />
    </SafeAreaView>
  );
}

function DockIcon({ name, active, onPress }: { name: React.ComponentProps<typeof MaterialCommunityIcons>['name']; active: boolean; onPress: () => void }) {
  return <Pressable style={styles.dockItem} onPress={onPress}><MaterialCommunityIcons name={name} size={26} color={active ? ACCENT : '#D8D8D8'} /></Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  topBar: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: '#2B2B2B', borderBottomWidth: 1, borderBottomColor: LINE },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  workspace: { flex: 1, flexDirection: 'row', backgroundColor: WORK },
  leftPanel: { width: 110, backgroundColor: PANEL, padding: 10, borderRightWidth: 1, borderRightColor: LINE },
  panelTitle: { color: '#fff', fontWeight: '700', marginBottom: 8 },
  barsRow: { flexDirection: 'row', justifyContent: 'space-between', height: 180 },
  bar: { width: 34, height: 180, borderRadius: 4, overflow: 'hidden', backgroundColor: '#555' },
  barFillHue: { flex: 1, backgroundColor: '#6AA8FF' },
  barFillSat: { flex: 1, opacity: 0.85 },
  knob: { position: 'absolute', left: -2, width: 38, height: 10, borderRadius: 2, borderWidth: 2, borderColor: '#fff' },
  colorPreview: { height: 34, borderRadius: 4, marginTop: 10, borderWidth: 1, borderColor: '#777' },
  correction: { color: '#fff', marginTop: 14, fontSize: 13, fontWeight: '600' },
  stabilizer: { color: '#bbb', marginTop: 4, fontSize: 12 },
  canvasArea: { flex: 1, padding: 10, justifyContent: 'center' },
  canvasFrame: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 2, overflow: 'hidden' },
  panelToggle: { position: 'absolute', left: 110, top: '45%', width: 22, height: 36, backgroundColor: '#555', borderTopRightRadius: 6, borderBottomRightRadius: 6, alignItems: 'center', justifyContent: 'center' },
  controls: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#2B2B2B', borderTopWidth: 1, borderTopColor: LINE },
  sliderRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  sliderLabel: { color: '#E6E6E6', width: 54, fontSize: 14 },
  pm: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  pmText: { color: '#fff', fontSize: 22, marginTop: -2 },
  track: { flex: 1, height: 6, backgroundColor: '#777', borderRadius: 3, marginHorizontal: 8, justifyContent: 'center' },
  trackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: ACCENT, borderRadius: 3 },
  opacityFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  checker: { backgroundColor: '#BDBDBD' },
  thumb: { position: 'absolute', marginLeft: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: '#EAEAEA', borderWidth: 2, borderColor: '#5AA7FF' },
  value: { color: '#fff', width: 44, textAlign: 'right', fontSize: 16 },
  dock: { height: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: '#1F1F1F', borderTopWidth: 1, borderTopColor: LINE, paddingBottom: 6 },
  dockItem: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  colorDot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#666' },
  dotText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  frameBadge: { width: 34, height: 28, borderRadius: 4, backgroundColor: '#4A90E2', alignItems: 'center', justifyContent: 'center' },
  frameText: { color: '#fff', fontWeight: '800' },
});
