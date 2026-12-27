import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import {
  Canvas as SkiaCanvas,
  Group,
  Path,
  Rect,
  Skia,
  SkPath,
} from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import type { Frame, Point, Stroke, StrokeTool } from '../types';
import { ONION_OPACITY } from '../types';

export interface CanvasProps {
  width: number;
  height: number;
  frame: Frame | null;
  /** Previous frames for onion skin (closest last). Rendered red. */
  prevFrames: Frame[];
  /** Next frame for onion skin. Rendered green. */
  nextFrame: Frame | null;
  onionSkinEnabled: boolean;
  activeTool: StrokeTool;
  activeColor: string;
  brushSize: number;
  opacity: number;
  /** Called when a stroke is finished (finger lifted). */
  onStrokeEnd: (stroke: Stroke) => void;
  /** Active layer id — strokes are committed only when set. */
  activeLayerId: string | null;
  backgroundColor?: string;
  onEyedrop?: (color: string) => void;
  onBucket?: (point: Point) => void;
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pointsToSvgPath(points: Point[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x} ${p.y} L ${p.x + 0.01} ${p.y + 0.01}`;
  }
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }
  let d = `M ${points[0].x} ${points[0].y}`;
  // Smooth with quadratic curves through midpoints.
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const next = points[i + 1];
    const mx = (p.x + next.x) / 2;
    const my = (p.y + next.y) / 2;
    d += ` Q ${p.x} ${p.y} ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function shapeToSvgPath(tool: StrokeTool, points: Point[]): string {
  if (points.length < 2) return pointsToSvgPath(points);
  const a = points[0];
  const b = points[points.length - 1];
  if (tool === 'line') {
    return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  }
  if (tool === 'rect') {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const w = Math.abs(b.x - a.x);
    const h = Math.abs(b.y - a.y);
    return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
  }
  if (tool === 'circle') {
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.abs(b.x - a.x) / 2;
    const ry = Math.abs(b.y - a.y) / 2;
    if (rx === 0 && ry === 0) return pointsToSvgPath([a]);
    const k = 0.5522847498;
    const ox = rx * k;
    const oy = ry * k;
    return [
      `M ${cx - rx} ${cy}`,
      `C ${cx - rx} ${cy - oy} ${cx - ox} ${cy - ry} ${cx} ${cy - ry}`,
      `C ${cx + ox} ${cy - ry} ${cx + rx} ${cy - oy} ${cx + rx} ${cy}`,
      `C ${cx + rx} ${cy + oy} ${cx + ox} ${cy + ry} ${cx} ${cy + ry}`,
      `C ${cx - ox} ${cy + ry} ${cx - rx} ${cy + oy} ${cx - rx} ${cy}`,
      'Z',
    ].join(' ');
  }
  return pointsToSvgPath(points);
}

function makeSkPath(stroke: { tool: StrokeTool; points: Point[] }): SkPath | null {
  const d =
    stroke.tool === 'brush' || stroke.tool === 'eraser'
      ? pointsToSvgPath(stroke.points)
      : shapeToSvgPath(stroke.tool, stroke.points);
  if (!d) return null;
  try {
    return Skia.Path.MakeFromSVGString(d);
  } catch {
    return null;
  }
}

interface StrokeRender {
  key: string;
  path: SkPath;
  tool: StrokeTool;
  color: string;
  size: number;
  opacity: number;
}

function buildStrokeRenders(frame: Frame | null): StrokeRender[] {
  if (!frame) return [];
  const out: StrokeRender[] = [];
  for (const layer of frame.layers) {
    if (!layer.visible) continue;
    for (const stroke of layer.strokes) {
      const path = makeSkPath(stroke);
      if (!path) continue;
      out.push({
        key: stroke.id,
        path,
        tool: stroke.tool,
        color: stroke.color,
        size: stroke.size,
        opacity: stroke.opacity,
      });
    }
  }
  return out;
}

function buildOnionRenders(frames: Frame[], tint: string, prefix: string): StrokeRender[] {
  const out: StrokeRender[] = [];
  for (let fi = 0; fi < frames.length; fi++) {
    const frame = frames[fi];
    for (const layer of frame.layers) {
      if (!layer.visible) continue;
      for (const stroke of layer.strokes) {
        const path = makeSkPath(stroke);
        if (!path) continue;
        // Render onion as plain tinted strokes (erasers shown as tint too, as guide).
        out.push({
          key: `${prefix}_${fi}_${stroke.id}`,
          path,
          tool: stroke.tool === 'eraser' ? 'brush' : stroke.tool,
          color: tint,
          size: stroke.size,
          opacity: 1,
        });
      }
    }
  }
  return out;
}

function StrokePath({ s, opacityOverride }: { s: StrokeRender; opacityOverride?: number }) {
  const isEraser = s.tool === 'eraser';
  return (
    <Path
      path={s.path}
      style="stroke"
      strokeWidth={s.size}
      strokeCap="round"
      strokeJoin="round"
      color={isEraser ? '#000000' : s.color}
      opacity={opacityOverride ?? s.opacity}
      blendMode={isEraser ? 'dstOut' : 'srcOver'}
    />
  );
}

const MemoStrokePath = React.memo(StrokePath, (a, b) => a.s === b.s && a.opacityOverride === b.opacityOverride);

export default function DrawingCanvas({
  width,
  height,
  frame,
  prevFrames,
  nextFrame,
  onionSkinEnabled,
  activeTool,
  activeColor,
  brushSize,
  opacity,
  onStrokeEnd,
  activeLayerId,
  backgroundColor = '#FFFFFF',
  onEyedrop,
  onBucket,
}: CanvasProps) {
  const [viewSize, setViewSize] = useState({ w: 0, h: 0 });
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const scaleRef = useRef(1);
  const translateRef = useRef({ x: 0, y: 0 });
  const startScaleRef = useRef(1);
  const startTranslateRef = useRef({ x: 0, y: 0 });

  const [livePoints, setLivePoints] = useState<Point[] | null>(null);
  const livePointsRef = useRef<Point[] | null>(null);
  const isDrawingRef = useRef(false);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setViewSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
  }, []);

  // Fit canvas into view when size known / project size changes.
  useEffect(() => {
    if (viewSize.w <= 0 || viewSize.h <= 0 || width <= 0 || height <= 0) return;
    const pad = 24;
    const availW = Math.max(100, viewSize.w - pad * 2);
    const availH = Math.max(100, viewSize.h - pad * 2);
    const s = Math.min(availW / width, availH / height, 2);
    const tx = (viewSize.w - width * s) / 2;
    const ty = (viewSize.h - height * s) / 2;
    setScale(s);
    setTranslate({ x: tx, y: ty });
    scaleRef.current = s;
    translateRef.current = { x: tx, y: ty };
  }, [viewSize.w, viewSize.h, width, height]);

  const screenToCanvas = useCallback((sx: number, sy: number): Point => {
    const s = scaleRef.current;
    const t = translateRef.current;
    return { x: (sx - t.x) / s, y: (sy - t.y) / s };
  }, []);

  const strokeRenders = useMemo(() => buildStrokeRenders(frame), [frame]);

  const onionPrevRenders = useMemo(() => {
    if (!onionSkinEnabled || prevFrames.length === 0) return [] as StrokeRender[];
    return buildOnionRenders(prevFrames, '#FF3B30', 'prev');
  }, [onionSkinEnabled, prevFrames]);

  const onionNextRenders = useMemo(() => {
    if (!onionSkinEnabled || !nextFrame) return [] as StrokeRender[];
    return buildOnionRenders([nextFrame], '#30D158', 'next');
  }, [onionSkinEnabled, nextFrame]);

  const livePath = useMemo(() => {
    if (!livePoints || livePoints.length === 0) return null;
    const at = activeTool as string;
    if (!(at === 'brush' || at === 'eraser' || at === 'line' || at === 'rect' || at === 'circle')) return null;
    return makeSkPath({ tool: activeTool, points: livePoints });
  }, [livePoints, activeTool]);

  const commitLiveStroke = useCallback(() => {
    const pts = livePointsRef.current;
    if (!pts || pts.length === 0) return;
    if (!activeLayerId) return;
    const tool: StrokeTool = activeTool;
    const finalPoints =
      tool === 'brush' || tool === 'eraser'
        ? pts
        : pts.length >= 2
          ? [pts[0], pts[pts.length - 1]]
          : pts;

    // Ignore degenerate shapes (no movement)
    if ((tool === 'line' || tool === 'rect' || tool === 'circle') && finalPoints.length === 2) {
      const [a, b] = finalPoints;
      if (Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5) return;
    }

    const stroke: Stroke = {
      id: uid('s'),
      tool: tool as any,
      color: activeColor,
      size: brushSize,
      opacity: tool === 'eraser' ? 1 : opacity,
      points: finalPoints.map((p) => ({ x: p.x, y: p.y })),
      createdAt: Date.now(),
      brushId: 'dip_hard',
    };
    onStrokeEnd(stroke);
  }, [activeTool, activeColor, brushSize, opacity, onStrokeEnd, activeLayerId]);

  // Pinch to zoom
  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .onStart(() => {
          startScaleRef.current = scaleRef.current;
          startTranslateRef.current = { ...translateRef.current };
        })
        .onUpdate((e) => {
          const nextScale = clamp(startScaleRef.current * e.scale, 0.2, 8);
          const focal = { x: e.focalX, y: e.focalY };
          const prevScale = startScaleRef.current;
          const prevT = startTranslateRef.current;
          const canvasX = (focal.x - prevT.x) / prevScale;
          const canvasY = (focal.y - prevT.y) / prevScale;
          const nextT = { x: focal.x - canvasX * nextScale, y: focal.y - canvasY * nextScale };
          scaleRef.current = nextScale;
          translateRef.current = nextT;
          setScale(nextScale);
          setTranslate(nextT);
        })
        .runOnJS(true),
    [],
  );

  // Two-finger pan (move view)
  const panView = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(2)
        .maxPointers(2)
        .onStart(() => {
          startTranslateRef.current = { ...translateRef.current };
        })
        .onUpdate((e) => {
          const next = {
            x: startTranslateRef.current.x + e.translationX,
            y: startTranslateRef.current.y + e.translationY,
          };
          translateRef.current = next;
          setTranslate(next);
        })
        .runOnJS(true),
    [],
  );

  // One-finger drawing
  const drawPan = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(1)
        .maxPointers(1)
        .onStart((e) => {
          if (!activeLayerId) return;
          const p = screenToCanvas(e.x, e.y);
          const at = activeTool as string;
          if (at === 'eyedropper') { onEyedrop?.(activeColor); return; }
          if (at === 'bucket' || at === 'fill') { onBucket?.(p); return; }
          if (!(at === 'brush' || at === 'eraser' || at === 'line' || at === 'rect' || at === 'circle')) return;
          isDrawingRef.current = true;
          const pts = [p];
          livePointsRef.current = pts;
          setLivePoints(pts);
        })
        .onUpdate((e) => {
          if (!isDrawingRef.current) return;
          const p = screenToCanvas(e.x, e.y);
          const prev = livePointsRef.current ?? [];
          const last = prev[prev.length - 1];
          if (last && (activeTool === 'brush' || activeTool === 'eraser')) {
            const dx = p.x - last.x;
            const dy = p.y - last.y;
            if (dx * dx + dy * dy < 0.8) return;
          }
          const next = activeTool === 'brush' || activeTool === 'eraser' ? [...prev, p] : [prev[0] ?? p, p];
          livePointsRef.current = next;
          setLivePoints(next);
        })
        .onEnd(() => {
          if (!isDrawingRef.current) return;
          isDrawingRef.current = false;
          const pts = livePointsRef.current;
          if (pts && pts.length > 0) {
            commitLiveStroke();
          }
          livePointsRef.current = null;
          setLivePoints(null);
        })
        .onFinalize(() => {
          if (isDrawingRef.current) {
            isDrawingRef.current = false;
            const pts = livePointsRef.current;
            if (pts && pts.length > 0) {
              commitLiveStroke();
            }
            livePointsRef.current = null;
            setLivePoints(null);
          }
        })
        .runOnJS(true),
    [activeLayerId, activeTool, screenToCanvas, commitLiveStroke, onEyedrop, onBucket, activeColor],
  );

  const viewGestures = useMemo(() => Gesture.Simultaneous(pinch, panView), [pinch, panView]);
  const composed = useMemo(() => Gesture.Race(viewGestures, drawPan), [viewGestures, drawPan]);

  const liveIsEraser = activeTool === 'eraser';

  return (
    <View style={styles.root} onLayout={onLayout}>
      <GestureDetector gesture={composed}>
        <View style={styles.root} collapsable={false}>
          {viewSize.w > 0 && viewSize.h > 0 ? (
            <SkiaCanvas style={{ width: viewSize.w, height: viewSize.h }}>
              <Group transform={[{ translateX: translate.x }, { translateY: translate.y }, { scale }]}>
                {/* Paper */}
                <Rect x={0} y={0} width={width} height={height} color={backgroundColor} />

                {/* Onion skin previous (red) */}
                {onionPrevRenders.map((s) => (
                  <MemoStrokePath key={s.key} s={s} opacityOverride={ONION_OPACITY} />
                ))}
                {/* Onion skin next (green) */}
                {onionNextRenders.map((s) => (
                  <MemoStrokePath key={s.key} s={s} opacityOverride={ONION_OPACITY} />
                ))}

                {/*
                  Strokes layer: use a layer so eraser (blendMode clear) punches through
                  strokes but not the paper background beneath.
                */}
                <Group layer>
                  {strokeRenders.map((s) => (
                    <MemoStrokePath key={s.key} s={s} />
                  ))}

                  {/* Live in-progress stroke */}
                  {livePath ? (
                    <Path
                      path={livePath}
                      style="stroke"
                      strokeWidth={brushSize}
                      strokeCap="round"
                      strokeJoin="round"
                      color={liveIsEraser ? '#000000' : activeColor}
                      opacity={liveIsEraser ? 1 : opacity}
                      blendMode={liveIsEraser ? 'dstOut' : 'srcOver'}
                    />
                  ) : null}
                </Group>

                {/* Canvas border */}
                <Rect
                  x={0}
                  y={0}
                  width={width}
                  height={height}
                  color="rgba(0,0,0,0.22)"
                  style="stroke"
                  strokeWidth={1 / Math.max(scale, 0.001)}
                />
              </Group>
            </SkiaCanvas>
          ) : null}
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
