
import { useEffect, useRef, useState } from "react";
import {
  Stage, Layer, Path, Line, Circle,
  Rect, Ellipse, Arrow, Text, Group
} from "react-konva";

import { useEditor } from "../../context/EditorContext";
import {
  PAGE_WIDTH as W,
  PAGE_HEIGHT as H,
  getStrokePath,
  getPenOpacity,
  distanceToSegment,
} from "./StrokeUtils";

import { recognizeShape } from "./shapeUtils";
import EditableImage from "../images/EditableImage";
import PaperBackground from "../../components/notebook/PaperBackground";

const uid = () => crypto.randomUUID();
const DRAW_TOOLS = ["pen", "highlighter", "shape", "lasso"];

function inside(point, polygon) {
  let hit = false;
  const [x, y] = point;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if (
      (a[1] > y) !== (b[1] > y) &&
      x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]
    ) hit = !hit;
  }
  return hit;
}

function center(obj) {
  if (obj.type === "image" || obj.type === "circle")
    return [obj.x, obj.y];

  if (["text", "sticker"].includes(obj.type))
    return [obj.x, obj.y];

  const pts = obj.points || [];
  if (!pts.length) return [0, 0];

  return [
    pts.reduce((n, p) => n + p[0], 0) / pts.length,
    pts.reduce((n, p) => n + p[1], 0) / pts.length,
  ];
}

function translate(obj, dx, dy) {
  if (obj.points) {
    return {
      ...obj,
      points: obj.points.map(p => [
        p[0] + dx, p[1] + dy, p[2] ?? 0.5
      ]),
    };
  }
  return {
    ...obj,
    x: (obj.x || 0) + dx,
    y: (obj.y || 0) + dy,
  };
}

function erase(objects, p, r) {
  let changed = false;

  const result = objects.flatMap(obj => {
    if (obj.locked || obj.type === "image") return [obj];

    if (obj.type === "circle") {
      const hit = Math.abs(
        Math.hypot(p[0] - obj.x, p[1] - obj.y) - obj.radius
      ) <= r + (obj.size || 3) / 2;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    if (obj.type === "text" || obj.type === "sticker") {
      const hit =
        Math.abs(p[0] - obj.x) < (obj.width || 120) &&
        Math.abs(p[1] - obj.y) < (obj.fontSize || 28) * 2;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    const pts = obj.points || [];
    if (!pts.length) return [obj];

    const radius = r + (obj.size || 3) / 2;

    const hit = pts.some((a, i) =>
      distanceToSegment(p, a, pts[i + 1] || a) < radius
    );

    if (!hit) return [obj];

    // Split freehand strokes; remove geometry as whole objects
    if (obj.type !== "pen" && obj.type !== "highlighter") {
      changed = true;
      return [];
    }

    // Densify long segments for partial erasing
    const samples = [pts[0]];

    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const count = Math.max(1, Math.ceil(d / 3));

      for (let j = 1; j <= count; j++) {
        const t = j / count;
        samples.push([
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          (a[2] ?? 0.5) + ((b[2] ?? 0.5) - (a[2] ?? 0.5)) * t,
        ]);
      }
    }

    let segment = [];
    const parts = [];

    for (const q of samples) {
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < radius) {
        if (segment.length) parts.push(segment);
        segment = [];
        changed = true;
      } else segment.push(q);
    }

    if (segment.length) parts.push(segment);

    return parts.map(points => ({
      ...obj,
      id: uid(),
      points,
    }));
  });

  return changed ? result : objects;
}

function Shape({ obj }) {
  const style = {
    stroke: obj.color,
    strokeWidth: obj.size || 3,
    fill: obj.fill || undefined,
    listening: false,
  };

  const points = obj.points || [];
  const a = points[0] || [0, 0];
  const b = points.at(-1) || a;

  if (obj.type === "circle") {
    return (
      <Circle
        x={obj.x} y={obj.y}
        radius={obj.radius}
        {...style}
      />
    );
  }

  if (obj.type === "line") {
    return (
      <Line
        points={[a[0], a[1], b[0], b[1]]}
        lineCap="round"
        {...style}
      />
    );
  }

  if (obj.type === "rectangle") {
    return (
      <Rect
        x={Math.min(a[0], b[0])}
        y={Math.min(a[1], b[1])}
        width={Math.abs(b[0] - a[0])}
        height={Math.abs(b[1] - a[1])}
        cornerRadius={obj.radius || 0}
        {...style}
      />
    );
  }

  if (obj.type === "ellipse") {
    return (
      <Ellipse
        x={(a[0] + b[0]) / 2}
        y={(a[1] + b[1]) / 2}
        radiusX={Math.abs(b[0] - a[0]) / 2}
        radiusY={Math.abs(b[1] - a[1]) / 2}
        {...style}
      />
    );
  }

  if (obj.type === "arrow") {
    return (
      <Arrow
        points={[a[0], a[1], b[0], b[1]]}
        pointerLength={14}
        pointerWidth={12}
        lineCap="round"
        {...style}
      />
    );
  }

  if (obj.type === "text" || obj.type === "sticker") {
    return (
      <Text
        x={obj.x} y={obj.y}
        text={obj.text}
        width={obj.width || 400}
        fontSize={obj.fontSize || 28}
        fontFamily={obj.fontFamily || "Arial"}
        fontStyle={obj.bold ? "bold" : "normal"}
        fill={obj.color || "#1e293b"}
        lineHeight={1.3}
        listening={false}
      />
    );
  }

  if (!points.length) return null;

  return (
    <Path
      data={getStrokePath(
        points,
        obj.size,
        obj.penType ||
          (obj.type === "highlighter" ? "highlighter" : "ballpoint")
      )}
      fill={obj.color}
      opacity={
        obj.opacity ??
        getPenOpacity(obj.penType || obj.type)
      }
      listening={false}
    />
  );
}

export default function DrawingCanvas({
  exportRef,
  template = "blank",
}) {
  const editor = useEditor();
  const latest = useRef(editor);
  latest.current = editor;

  const wrapper = useRef(null);
  const stageRef = useRef(null);
  const session = useRef(null);
  const previewRef = useRef(null);
  const raf = useRef(null);

  const [width, setWidth] = useState(W);
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);
  const [selection, setSelection] = useState([]);

  useEffect(() => {
    const observer = new ResizeObserver(entries =>
      setWidth(Math.max(1, entries[0].contentRect.width))
    );
    if (wrapper.current) observer.observe(wrapper.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
  }, []);

  const scale = Math.min(1, width / W) * editor.zoom;

  function getPoint(e) {
    const pos = stageRef.current?.getPointerPosition();
    if (!pos) return null;
    return [
      pos.x / scale,
      pos.y / scale,
      e.evt.pointerType === "pen"
        ? Math.max(0.01, e.evt.pressure || 0.5)
        : 0.5,
    ];
  }

  function scheduleDraft(s) {
    if (raf.current !== null) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = null;
      if (session.current !== s) return;

      setDraft({
        type: s.mode === "shape" ? s.shape : s.mode,
        points: [...s.points],
        color: s.color,
        fill: s.fill,
        size: s.size,
        penType: s.penType,
        opacity: getPenOpacity(s.penType),
      });
    });
  }

  function down(e) {
    if (session.current) return;

    const state = latest.current;
    const mode = state.tool;
    const p = getPoint(e);

    if (!p) return;

    if (mode === "image") {
      if (e.target.getClassName() === "Rect") {
        state.setSelectedImageId(null);
      }
      return;
    }

    if (e.evt.button !== undefined && e.evt.button !== 0) return;
    if (p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) return;

    if (mode === "text") {
      const text = window.prompt("Enter text for your note:");
      if (text?.trim()) {
        state.add({
          id: uid(),
          type: "text",
          x: p[0], y: p[1],
          text: text.trim(),
          color: state.color,
          fontSize: Math.max(18, state.size * 5),
          width: Math.min(440, W - p[0]),
          bold: false,
        });
      }
      return;
    }

    if (mode === "sticker") {
      state.add({
        id: uid(),
        type: "sticker",
        x: p[0], y: p[1],
        text: "⭐",
        color: state.color,
        width: 80,
        fontSize: Math.max(24, state.size * 8),
      });
      return;
    }

    if (mode === "move" && !selection.length) return;

    if (![
      "pen", "highlighter", "shape",
      "lasso", "move", "eraser"
    ].includes(mode)) return;

    const s = {
      pointerId: e.evt.pointerId,
      mode,
      shape: state.shapeType,
      penType: mode === "highlighter"
        ? "highlighter"
        : state.penType,
      color: state.color,
      size: mode === "highlighter"
        ? Math.max(16, state.size * 3)
        : state.size,
      fill: state.shapeFill ? state.fillColor : undefined,
      points: [p],
      start: p,
      original: state.objects,
      selected: [...selection],
    };

    session.current = s;

    try {
      e.evt.target?.setPointerCapture?.(e.evt.pointerId);
    } catch {}

    if (mode === "eraser") {
      const next = erase(state.objects, p, 12 / scale);
      previewRef.current = next;
      setPreview(next);
    } else if (DRAW_TOOLS.includes(mode)) {
      scheduleDraft(s);
    }
  }

  function move(e) {
    const s = session.current;
    if (!s || e.evt.pointerId !== s.pointerId) return;

    const p = getPoint(e);
    if (!p) return;

    if (DRAW_TOOLS.includes(s.mode)) {
      if (s.mode === "shape") {
        s.points = [s.start, p];
      } else s.points.push(p);
      scheduleDraft(s);
    }

    if (s.mode === "eraser") {
      const next = erase(
        previewRef.current || s.original,
        p,
        12 / scale
      );
      previewRef.current = next;
      setPreview(next);
    }

    if (s.mode === "move") {
      const dx = p[0] - s.start[0];
      const dy = p[1] - s.start[1];

      const next = s.original.map(obj =>
        s.selected.includes(obj.id)
          ? translate(obj, dx, dy)
          : obj
      );

      previewRef.current = next;
      setPreview(next);
    }
  }

  function finish(e, cancelled = false) {
    const s = session.current;
    if (!s || s.pointerId !== e.evt.pointerId) return;

    const state = latest.current;
    const p = getPoint(e);

    if (!cancelled) {
      if (p && DRAW_TOOLS.includes(s.mode)) {
        if (s.mode === "shape") s.points = [s.start, p];
        else s.points.push(p);
      }

      if (s.mode === "pen" || s.mode === "highlighter") {
        const recognized =
          s.mode === "pen" && state.autoShape
            ? recognizeShape(s.points)
            : null;

        state.add({
          id: uid(),
          ...(recognized || {
            type: s.mode,
            points: [...s.points],
          }),
          penType: s.penType,
          color: s.color,
          size: s.size,
          opacity: getPenOpacity(s.penType),
        });
      }

      if (s.mode === "shape") {
        const a = s.points[0];
        const b = s.points.at(-1);

        if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 4) {
          state.add({
            id: uid(),
            type: s.shape,
            points: s.points,
            color: s.color,
            fill: s.fill,
            size: s.size,
          });
        }
      }

      if (s.mode === "lasso" && s.points.length > 2) {
        const ids = state.objects.filter(obj =>
          !obj.locked && inside(center(obj), s.points)
        ).map(obj => obj.id);

        setSelection(ids);
        if (ids.length) state.setTool("move");
      }

      if (
        ["eraser", "move"].includes(s.mode) &&
        previewRef.current &&
        JSON.stringify(previewRef.current) !==
          JSON.stringify(s.original)
      ) {
        state.replace(previewRef.current);
      }
    }

    session.current = null;
    previewRef.current = null;
    if (raf.current !== null) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }
    setDraft(null);
    setPreview(null);
  }

  useEffect(() => {
    if (!["lasso", "move"].includes(editor.tool))
      setSelection([]);
  }, [editor.tool]);

  const items = preview || editor.objects;

  return (
    <div ref={wrapper} className="w-full">
      <div className="mx-auto w-fit bg-white shadow-xl">
        <Stage
          ref={node => {
            stageRef.current = node;
            if (exportRef) exportRef.current = node;
          }}
          width={W * scale}
          height={H * scale}
          scaleX={scale}
          scaleY={scale}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={e => finish(e, true)}
          style={{ touchAction: "none" }}
        >
          <Layer>
            <PaperBackground template={template}/>

            {items.map(obj => obj.type === "image" ? (
              <EditableImage
                key={obj.id}
                object={obj}
                selected={
                  editor.tool === "image" &&
                  editor.selectedImageId === obj.id
                }
                onSelect={editor.setSelectedImageId}
                onChange={editor.updateObject}
                readOnly={
                  editor.tool !== "image" ||
                  obj.locked
                }
              />
            ) : (
              <Shape key={obj.id} obj={obj}/>
            ))}

            {draft?.type === "lasso" ? (
              <Line
                points={draft.points.flatMap(p => p.slice(0, 2))}
                stroke="#6366f1"
                strokeWidth={2}
                dash={[7, 5]}
                closed
                listening={false}
              />
            ) : draft && (
              <Shape obj={draft}/>
            )}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
