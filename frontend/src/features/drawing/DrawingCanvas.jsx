
import { useEffect, useRef, useState } from "react";
import {
  Stage, Layer, Rect, Line, Circle, Ellipse,
  Arrow, Path, Text, Group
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
import { SHAPE_TYPES, getShapeGeometry, flatShapePoints } from "./shapeGeometry";
import PaperBackground from "../../components/notebook/PaperBackground";
import EditableImage from "../images/EditableImage";
import EditableTextBox from "./EditableTextBox";

const uid = () => crypto.randomUUID();
const DRAW_TOOLS = ["pen", "highlighter", "shape", "lasso", "ruler"];

function inside([x, y], polygon) {
  let result = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];

    if ((a[1] > y) !== (b[1] > y) &&
        x < (b[0] - a[0]) * (y - a[1]) /
          (b[1] - a[1]) + a[0]) {
      result = !result;
    }
  }

  return result;
}

function center(obj) {
  if (["circle", "image", "text", "sticker"].includes(obj.type)) {
    return [obj.x, obj.y];
  }

  if (obj.type === "ruler") {
    return [(obj.x1 + obj.x2) / 2, (obj.y1 + obj.y2) / 2];
  }

  const pts = obj.points || [];
  if (!pts.length) return [0, 0];

  return [
    pts.reduce((n, p) => n + p[0], 0) / pts.length,
    pts.reduce((n, p) => n + p[1], 0) / pts.length,
  ];
}

function translate(obj, dx, dy) {
  if (obj.type === "ruler") {
    return {
      ...obj,
      x1: obj.x1 + dx, y1: obj.y1 + dy,
      x2: obj.x2 + dx, y2: obj.y2 + dy,
    };
  }

  if (obj.points) {
    return {
      ...obj,
      points: obj.points.map(p => [
        p[0] + dx, p[1] + dy, p[2] ?? 0.5,
      ]),
    };
  }

  return {
    ...obj,
    x: obj.x + dx,
    y: obj.y + dy,
  };
}

function erase(objects, point, radius) {
  let changed = false;

  const result = objects.flatMap(obj => {
    if (obj.locked || obj.type === "image") return [obj];

    const threshold = radius + (obj.size || 3) / 2;

    if (obj.type === "circle") {
      const hit = Math.abs(
        Math.hypot(point[0] - obj.x, point[1] - obj.y) -
        obj.radius
      ) <= threshold;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    if (["text", "sticker"].includes(obj.type)) {
      const hit =
        point[0] >= obj.x - threshold &&
        point[0] <= obj.x + (obj.width || 350) + threshold &&
        point[1] >= obj.y - threshold &&
        point[1] <= obj.y + (obj.fontSize || 26) * 4;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    if (obj.type === "ruler") {
      const hit = distanceToSegment(
        point,
        [obj.x1, obj.y1],
        [obj.x2, obj.y2]
      ) <= threshold;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    const points = obj.points || [];
    if (!points.length) return [obj];

    const hit = points.some((p, i) =>
      distanceToSegment(
        point, p, points[i + 1] || p
      ) <= threshold
    );

    if (!hit) return [obj];

    if (!["pen", "highlighter"].includes(obj.type)) {
      changed = true;
      return [];
    }

    const sampled = [points[0]];

    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const distance = Math.hypot(
        b[0] - a[0], b[1] - a[1]
      );
      const steps = Math.max(1, Math.ceil(distance / 3));

      for (let j = 1; j <= steps; j++) {
        const t = j / steps;
        sampled.push([
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          (a[2] ?? 0.5) +
            ((b[2] ?? 0.5) - (a[2] ?? 0.5)) * t,
        ]);
      }
    }

    let section = [];
    const pieces = [];
    let removed = false;

    for (const p of sampled) {
      const near = Math.hypot(
        p[0] - point[0],
        p[1] - point[1]
      ) <= threshold;

      if (near) {
        removed = true;
        if (section.length) pieces.push(section);
        section = [];
      } else {
        section.push(p);
      }
    }

    if (section.length) pieces.push(section);
    if (!removed) return [obj];

    changed = true;

    return pieces.map(part => ({
      ...obj,
      id: uid(),
      points: part,
    }));
  });

  return changed ? result : objects;
}

export function ShapeNode({ obj }) {
  const style = {
    stroke: obj.color || "#1e293b",
    strokeWidth: obj.size || 3,
    fill: obj.fill || undefined,
    listening: false,
    lineCap: "round",
    lineJoin: "round",
  };

  if (obj.type === "circle") {
    return (
      <Circle
        x={obj.x}
        y={obj.y}
        radius={obj.radius}
        {...style}
      />
    );
  }

  if (SHAPE_TYPES.has(obj.type)) {
    const g = getShapeGeometry(obj);

    if (obj.type === "rectangle" ||
        obj.type === "rounded-rectangle") {
      return (
        <Rect
          x={g.x}
          y={g.y}
          width={g.width}
          height={g.height}
          cornerRadius={
            obj.type === "rounded-rectangle" ? 18 : 0
          }
          {...style}
        />
      );
    }

    if (obj.type === "ellipse") {
      return (
        <Ellipse
          x={g.cx}
          y={g.cy}
          radiusX={g.rx}
          radiusY={g.ry}
          {...style}
        />
      );
    }

    if (["arrow", "double-arrow"].includes(obj.type)) {
      const arrowPoints = flatShapePoints(g);
      return (
        <Arrow
          points={arrowPoints}
          pointerLength={14}
          pointerWidth={12}
          pointerAtBeginning={obj.type === "double-arrow"}
          pointerAtEnding
          {...style}
          fill={obj.color}
        />
      );
    }

    if (obj.type === "cross") {
      return (
        <Group listening={false}>
          <Line
            points={[g.x, g.y, g.x + g.width, g.y + g.height]}
            {...style}
          />
          <Line
            points={[g.x + g.width, g.y, g.x, g.y + g.height]}
            {...style}
          />
        </Group>
      );
    }

    if (obj.type === "database" || obj.type === "cylinder") {
      return (
        <Group listening={false}>
          <Rect
            x={g.x}
            y={g.y + g.height * 0.13}
            width={g.width}
            height={g.height * 0.74}
            {...style}
          />
          <Ellipse
            x={g.cx}
            y={g.y + g.height * 0.13}
            radiusX={g.rx}
            radiusY={g.height * 0.13}
            {...style}
          />
          <Ellipse
            x={g.cx}
            y={g.y + g.height * 0.87}
            radiusX={g.rx}
            radiusY={g.height * 0.13}
            {...style}
          />
          {obj.type === "database" && (
            <Ellipse
              x={g.cx}
              y={g.cy}
              radiusX={g.rx}
              radiusY={g.height * 0.13}
              stroke={style.stroke}
              strokeWidth={style.strokeWidth}
              fillEnabled={false}
            />
          )}
        </Group>
      );
    }

    return (
      <Line
        points={flatShapePoints(g)}
        closed={g.closed}
        {...style}
        fill={g.closed ? obj.fill : undefined}
      />
    );
  }

  if (obj.type === "ruler") {
    const length = Math.hypot(
      obj.x2 - obj.x1,
      obj.y2 - obj.y1
    );

    return (
      <Group listening={false}>
        <Line
          points={[obj.x1, obj.y1, obj.x2, obj.y2]}
          stroke={obj.color}
          strokeWidth={obj.size || 2}
        />
        <Text
          x={(obj.x1 + obj.x2) / 2}
          y={(obj.y1 + obj.y2) / 2 - 22}
          text={`${(length * 210 / W).toFixed(1)} mm`}
          fontSize={15}
          fill={obj.color}
        />
      </Group>
    );
  }

  if (obj.type === "sticker") {
    return (
      <Text
        x={obj.x}
        y={obj.y}
        text={obj.text}
        fontSize={obj.fontSize || 44}
        width={obj.width || 90}
        listening={false}
      />
    );
  }

  if (!obj.points?.length) return null;

  const penType = obj.penType ||
    (obj.type === "highlighter"
      ? "highlighter"
      : "ballpoint");

  return (
    <Path
      data={getStrokePath(
        obj.points,
        obj.size || 3,
        penType
      )}
      fill={obj.color}
      opacity={obj.opacity ?? getPenOpacity(penType)}
      listening={false}
      perfectDrawEnabled={false}
    />
  );
}

export default function DrawingCanvas({
  template = "blank",
  exportRef,
}) {
  const editor = useEditor();
  const latest = useRef(editor);
  latest.current = editor;

  const wrapper = useRef(null);
  const stageRef = useRef(null);
  const sessionRef = useRef(null);
  const previewRef = useRef(null);
  const rafRef = useRef(null);
  const inputRef = useRef(null);
  const editingRef = useRef(null);
  const textValueRef = useRef("");

  const [width, setWidth] = useState(W);
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);
  const [selectedTextId, setSelectedTextId] = useState(null);
  const [textSession, setTextSession] = useState(null);
  const [textValue, setTextValue] = useState("");

  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;

    const observer = new ResizeObserver(entries => {
      setWidth(Math.max(1, entries[0].contentRect.width));
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!textSession) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [textSession?.id]);

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const scale = Math.min(1, width / W) * editor.zoom;

  function getPoint(e) {
    const p = stageRef.current?.getPointerPosition();
    if (!p) return null;

    return [
      p.x / scale,
      p.y / scale,
      e.evt.pointerType === "pen"
        ? Math.max(0.01, e.evt.pressure || 0.5)
        : 0.5,
    ];
  }

  function openText(point, existing = null) {
    if (editingRef.current) return;

    const state = latest.current;
    const obj = existing
      ? { ...existing, existing: true }
      : {
          id: uid(),
          type: "text",
          x: Math.min(W - 100, point[0]),
          y: Math.min(H - 40, point[1]),
          width: 350,
          text: "",
          fontSize: state.fontSize,
          fontFamily: state.fontFamily,
          bold: state.textBold,
          color: state.color,
          align: "left",
          padding: 12,
          existing: false,
        };

    editingRef.current = obj;
    textValueRef.current = obj.text || "";
    setTextValue(obj.text || "");
    setTextSession(obj);
    setSelectedTextId(obj.id);
  }

  function finishText(save = true) {
    const obj = editingRef.current;
    if (!obj) return;

    editingRef.current = null;

    if (save && textValueRef.current.trim()) {
      const { existing, ...data } = obj;
      const updated = {
        ...data,
        text: textValueRef.current.trimEnd(),
      };

      if (existing) latest.current.updateObject(updated);
      else latest.current.add(updated);
    }

    setTextSession(null);
    setTextValue("");
    textValueRef.current = "";
  }

  function queueDraft(s) {
    if (rafRef.current !== null) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (sessionRef.current !== s) return;

      const type = s.mode === "shape" ? s.shapeType : s.mode;
      const a = s.points[0];
      const b = s.points.at(-1);

      setDraft({
        id: "draft",
        type,
        points: [...s.points],
        color: s.color,
        size: s.size,
        fill: s.fill,
        penType: s.penType,
        ...(type === "circle" ? {
          x: (a[0] + b[0]) / 2,
          y: (a[1] + b[1]) / 2,
          radius: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2,
        } : {}),
        ...(type === "ruler" ? {
          x1: a[0], y1: a[1],
          x2: b[0], y2: b[1],
        } : {}),
      });
    });
  }

  function down(e) {
    if (sessionRef.current || editingRef.current) return;

    const state = latest.current;
    const mode = state.tool;

    if (e.evt.button !== undefined && e.evt.button !== 0) return;

    if (mode === "image") {
      if (e.target.getClassName() === "Stage") {
        state.setSelectedImageId(null);
      }
      return;
    }

    const p = getPoint(e);

    if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) {
      return;
    }

    if (mode === "text") {
      if (e.target.getClassName() === "Text") return;
      setSelectedTextId(null);
      openText(p);
      return;
    }

    if (mode === "sticker") {
      state.add({
        id: uid(),
        type: "sticker",
        x: p[0], y: p[1],
        width: 90,
        fontSize: 44,
        text: state.sticker,
      });
      return;
    }

    if (mode === "move" && !state.selectedIds.length) return;

    if (![
      ...DRAW_TOOLS, "eraser", "move"
    ].includes(mode)) return;

    const s = {
      pointerId: e.evt.pointerId,
      mode,
      points: [p],
      start: p,
      original: state.objects,
      selectedIds: [...state.selectedIds],
      color: state.color,
      size: state.size,
      penType: mode === "highlighter" ? "highlighter" : state.penType,
      shapeType: state.shapeType,
      fill: state.shapeFill ? state.fillColor : undefined,
    };

    sessionRef.current = s;

    if (mode === "eraser") {
      const next = erase(state.objects, p, 12 / scale);
      previewRef.current = next;
      setPreview(next);
    } else if (DRAW_TOOLS.includes(mode)) {
      queueDraft(s);
    }
  }

  function move(e) {
    const s = sessionRef.current;
    if (!s || s.pointerId !== e.evt.pointerId) return;

    const p = getPoint(e);
    if (!p) return;

    if (DRAW_TOOLS.includes(s.mode)) {
      if (["shape", "ruler"].includes(s.mode)) {
        s.points = [s.start, p];
      } else {
        s.points.push(p);
      }
      queueDraft(s);
      return;
    }

    if (s.mode === "eraser") {
      const next = erase(previewRef.current || s.original, p, 12 / scale);
      previewRef.current = next;
      setPreview(next);
    }

    if (s.mode === "move") {
      const dx = p[0] - s.start[0];
      const dy = p[1] - s.start[1];
      const ids = new Set(s.selectedIds);

      const next = s.original.map(obj =>
        ids.has(obj.id) && !obj.locked
          ? translate(obj, dx, dy)
          : obj
      );

      previewRef.current = next;
      setPreview(next);
    }
  }

  function finish(e, cancelled = false) {
    const s = sessionRef.current;
    if (!s || s.pointerId !== e.evt.pointerId) return;

    const state = latest.current;
    const p = getPoint(e);

    if (!cancelled) {
      if (p && DRAW_TOOLS.includes(s.mode)) {
        if (["shape", "ruler"].includes(s.mode)) {
          s.points = [s.start, p];
        } else s.points.push(p);
      }

      if (["pen", "highlighter"].includes(s.mode)) {
        const recognized = s.mode === "pen" && state.autoShape
          ? recognizeShape(s.points)
          : null;

        state.add({
          id: uid(),
          ...(recognized || {
            type: s.mode,
            points: [...s.points],
          }),
          color: s.color,
          size: s.size,
          penType: s.penType,
          opacity: getPenOpacity(s.penType),
        });
      }

      if (s.mode === "shape") {
        const a = s.points[0];
        const b = s.points.at(-1);
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);

        if (length >= 5) {
          state.add({
            id: uid(),
            type: s.shapeType,
            points: [...s.points],
            ...(s.shapeType === "circle" ? {
              x: (a[0] + b[0]) / 2,
              y: (a[1] + b[1]) / 2,
              radius: length / 2,
            } : {}),
            color: s.color,
            size: s.size,
            fill: s.fill,
          });
        }
      }

      if (s.mode === "ruler") {
        const a = s.points[0];
        const b = s.points.at(-1);

        if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 8) {
          state.add({
            id: uid(),
            type: "ruler",
            x1: a[0], y1: a[1],
            x2: b[0], y2: b[1],
            size: 2,
            color: s.color,
          });
        }
      }

      if (s.mode === "lasso" && s.points.length >= 3) {
        const ids = state.objects
          .filter(obj => !obj.locked && inside(center(obj), s.points))
          .map(obj => obj.id);

        state.setSelectedIds(ids);
        if (ids.length) state.setTool("move");
      }

      if (["eraser", "move"].includes(s.mode) &&
          previewRef.current &&
          JSON.stringify(previewRef.current) !== JSON.stringify(s.original)) {
        state.replace(previewRef.current);
      }
    }

    sessionRef.current = null;
    previewRef.current = null;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    setDraft(null);
    setPreview(null);
  }

  const items = preview || editor.objects;

  return (
    <div ref={wrapper} className="w-full">
      <div
        className="relative mx-auto bg-white shadow-xl"
        style={{
          width: W * scale,
          height: H * scale,
        }}
      >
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
            <PaperBackground template={template} />

            {items.map(obj => {
              if (obj.type === "image") {
                return (
                  <EditableImage
                    key={obj.id}
                    object={obj}
                    selected={editor.tool === "image" &&
                      editor.selectedImageId === obj.id}
                    onSelect={editor.setSelectedImageId}
                    onChange={editor.updateObject}
                    readOnly={editor.tool !== "image" || obj.locked}
                  />
                );
              }

              if (obj.type === "text") {
                return (
                  <EditableTextBox
                    key={obj.id}
                    object={obj}
                    selected={selectedTextId === obj.id && !textSession}
                    editable={!textSession &&
                      ["text", "move"].includes(editor.tool)}
                    onSelect={setSelectedTextId}
                    onEdit={obj => openText(null, obj)}
                    onChange={editor.updateObject}
                  />
                );
              }

              return <ShapeNode key={obj.id} obj={obj} />;
            })}

            {draft?.type === "lasso" ? (
              <Line
                points={draft.points.flatMap(p => p.slice(0, 2))}
                stroke="#6366f1"
                strokeWidth={2}
                dash={[7, 5]}
                closed
                listening={false}
              />
            ) : draft && <ShapeNode obj={draft} />}
          </Layer>
        </Stage>

        {textSession && (
          <div
            className="absolute z-50"
            style={{
              left: textSession.x * scale,
              top: textSession.y * scale,
              width: Math.max(
                80,
                Math.min(textSession.width, W - textSession.x) * scale
              ),
            }}
            onPointerDown={e => e.stopPropagation()}
          >
            <textarea
              ref={inputRef}
              value={textValue}
              rows={4}
              onChange={e => {
                textValueRef.current = e.target.value;
                setTextValue(e.target.value);
              }}
              onKeyDown={e => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  finishText(true);
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  finishText(false);
                }
              }}
              placeholder="Write notes here..."
              className="w-full rounded-t-md border-2 border-indigo-500 bg-white p-2 outline-none"
              style={{
                fontSize: textSession.fontSize * scale,
                fontFamily: textSession.fontFamily,
                color: textSession.color,
                lineHeight: 1.3,
              }}
            />
            <div className="flex gap-2 rounded-b-md bg-white p-2 shadow">
              <button
                onClick={() => finishText(true)}
                className="rounded bg-indigo-600 px-3 py-1.5 text-xs text-white"
              >
                Save
              </button>
              <button
                onClick={() => finishText(false)}
                className="rounded bg-slate-100 px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
