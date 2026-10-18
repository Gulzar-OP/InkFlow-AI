
import { useEffect, useRef, useState } from "react";

import {
  Stage,
  Layer,
  Path,
  Line,
  Circle,
  Rect,
  Ellipse,
  Arrow,
  Text,
  Group,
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
import PaperBackground from "../../components/notebook/PaperBackground";
import EditableImage from "../images/EditableImage";

const uid = () => crypto.randomUUID();

const DRAWING_TOOLS = [
  "pen",
  "highlighter",
  "shape",
  "ruler",
  "lasso",
];

const FREEHAND = ["pen", "highlighter"];

function pointInside(point, polygon) {
  let inside = false;
  const [x, y] = point;

  for (
    let i = 0, j = polygon.length - 1;
    i < polygon.length;
    j = i++
  ) {
    const a = polygon[i];
    const b = polygon[j];

    if (
      (a[1] > y) !== (b[1] > y) &&
      x < ((b[0] - a[0]) * (y - a[1])) /
        (b[1] - a[1]) + a[0]
    ) {
      inside = !inside;
    }
  }

  return inside;
}

function getObjectCenter(obj) {
  if (
    ["circle", "image", "text", "sticker"].includes(obj.type)
  ) {
    return [obj.x, obj.y];
  }

  if (obj.type === "ruler") {
    return [
      (obj.x1 + obj.x2) / 2,
      (obj.y1 + obj.y2) / 2,
    ];
  }

  const pts = obj.points || [];
  if (!pts.length) return [0, 0];

  return [
    pts.reduce((s, p) => s + p[0], 0) / pts.length,
    pts.reduce((s, p) => s + p[1], 0) / pts.length,
  ];
}

function moveObject(obj, dx, dy) {
  if (obj.type === "ruler") {
    return {
      ...obj,
      x1: obj.x1 + dx,
      y1: obj.y1 + dy,
      x2: obj.x2 + dx,
      y2: obj.y2 + dy,
    };
  }

  if (obj.points) {
    return {
      ...obj,
      points: obj.points.map(p => [
        p[0] + dx,
        p[1] + dy,
        p[2] ?? 0.5,
      ]),
    };
  }

  return {
    ...obj,
    x: (obj.x || 0) + dx,
    y: (obj.y || 0) + dy,
  };
}

function splitStroke(points, location, radius) {
  let removed = false;
  const samples = [];

  for (let i = 0; i < points.length; i++) {
    if (i === 0) {
      samples.push(points[i]);
      continue;
    }

    const a = points[i - 1];
    const b = points[i];

    const d = Math.hypot(
      b[0] - a[0],
      b[1] - a[1]
    );

    const steps = Math.max(1, Math.ceil(d / 3));

    for (let j = 1; j <= steps; j++) {
      const t = j / steps;

      samples.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        (a[2] ?? 0.5) +
          ((b[2] ?? 0.5) - (a[2] ?? 0.5)) * t,
      ]);
    }
  }

  const fragments = [];
  let current = [];

  for (const p of samples) {
    const hit = Math.hypot(
      p[0] - location[0],
      p[1] - location[1]
    ) <= radius;

    if (hit) {
      removed = true;

      if (current.length) fragments.push(current);
      current = [];
    } else {
      current.push(p);
    }
  }

  if (current.length) fragments.push(current);

  return { removed, fragments };
}

function eraseAt(objects, point, radius) {
  let changed = false;

  const next = objects.flatMap(obj => {
    if (obj.locked || obj.type === "image") {
      return [obj];
    }

    const r = radius + (obj.size || 3) / 2;

    if (obj.type === "circle") {
      const dist = Math.hypot(
        point[0] - obj.x,
        point[1] - obj.y
      );

      const hit = Math.abs(dist - obj.radius) < r;
      if (hit) changed = true;

      return hit ? [] : [obj];
    }

    if (obj.type === "text" || obj.type === "sticker") {
      const hit =
        point[0] >= obj.x - r &&
        point[0] <= obj.x + (obj.width || 200) + r &&
        point[1] >= obj.y - r &&
        point[1] <= obj.y + (obj.fontSize || 28) * 3;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    if (obj.type === "ruler") {
      const hit = distanceToSegment(
        point,
        [obj.x1, obj.y1],
        [obj.x2, obj.y2]
      ) < r;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    const pts = obj.points || [];

    const hit = pts.some((p, i) =>
      distanceToSegment(
        point,
        p,
        pts[i + 1] || p
      ) <= r
    );

    if (!hit) return [obj];

    if (!FREEHAND.includes(obj.type)) {
      changed = true;
      return [];
    }

    const { removed, fragments } = splitStroke(
      pts, point, r
    );

    if (!removed) return [obj];

    changed = true;

    return fragments.map(points => ({
      ...obj,
      id: uid(),
      points,
    }));
  });

  return changed ? next : objects;
}

function RenderObject({
  obj,
  onTextSelect,
  allowTextEdit = false,
}) {
  const style = {
    stroke: obj.color || "#1e293b",
    strokeWidth: obj.size || 3,
    fill: obj.fill || undefined,
    listening: false,
  };

  const pts = obj.points || [];
  const a = pts[0] || [0, 0];
  const b = pts.at(-1) || a;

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

  if (obj.type === "rectangle") {
    return (
      <Rect
        x={Math.min(a[0], b[0])}
        y={Math.min(a[1], b[1])}
        width={Math.abs(a[0] - b[0])}
        height={Math.abs(a[1] - b[1])}
        cornerRadius={obj.cornerRadius || 0}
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

  if (obj.type === "triangle") {
    const cx = (a[0] + b[0]) / 2;

    return (
      <Line
        points={[
          cx, a[1],
          b[0], b[1],
          a[0], b[1],
        ]}
        closed
        {...style}
      />
    );
  }

  if (obj.type === "arrow") {
    return (
      <Arrow
        points={[
          a[0], a[1],
          b[0], b[1],
        ]}
        pointerWidth={12}
        pointerLength={14}
        lineCap="round"
        {...style}
      />
    );
  }

  if (obj.type === "line") {
    return (
      <Line
        points={[
          a[0], a[1],
          b[0], b[1],
        ]}
        lineCap="round"
        {...style}
      />
    );
  }

  if (obj.type === "ruler") {
    const dx = obj.x2 - obj.x1;
    const dy = obj.y2 - obj.y1;

    const length = Math.hypot(dx, dy);
    const millimeters = length * 210 / W;

    const nx = length ? -dy / length : 0;
    const ny = length ? dx / length : 1;

    const marks = [];

    for (let t = 0; t <= length; t += W / 210 * 5) {
      const x = obj.x1 + dx * (t / length);
      const y = obj.y1 + dy * (t / length);
      const major = Math.round(t / (W / 210 * 5)) % 2 === 0;

      marks.push(
        <Line
          key={t}
          points={[
            x, y,
            x + nx * (major ? 12 : 6),
            y + ny * (major ? 12 : 6),
          ]}
          stroke={obj.color}
          strokeWidth={1}
          listening={false}
        />
      );
    }

    return (
      <Group listening={false}>
        <Line
          points={[
            obj.x1, obj.y1,
            obj.x2, obj.y2,
          ]}
          stroke={obj.color}
          strokeWidth={obj.size || 2}
        />
        {marks}
        <Text
          x={(obj.x1 + obj.x2) / 2 + nx * 15}
          y={(obj.y1 + obj.y2) / 2 + ny * 15}
          text={`${millimeters.toFixed(1)} mm`}
          fontSize={15}
          fill={obj.color}
        />
      </Group>
    );
  }

  if (obj.type === "text" || obj.type === "sticker") {
    return (
      <Text
        x={obj.x}
        y={obj.y}
        width={obj.width || 350}
        text={obj.text || ""}
        fontSize={obj.fontSize || 28}
        fontFamily={obj.fontFamily || "Arial"}
        fontStyle={obj.bold ? "bold" : "normal"}
        fill={obj.color || "#1e293b"}
        lineHeight={1.3}
        listening={allowTextEdit}
        onPointerDown={e => {
          if (!allowTextEdit) return;
          e.cancelBubble = true;
          onTextSelect?.(obj);
        }}
        onTap={e => {
          if (!allowTextEdit) return;
          e.cancelBubble = true;
          onTextSelect?.(obj);
        }}
      />
    );
  }

  if (!pts.length) return null;

  const penType =
    obj.penType ||
    (obj.type === "highlighter"
      ? "highlighter"
      : "ballpoint");

  return (
    <Path
      data={getStrokePath(
        pts,
        obj.size || 3,
        penType
      )}
      fill={obj.color}
      opacity={
        obj.opacity ?? getPenOpacity(penType)
      }
      perfectDrawEnabled={false}
      listening={false}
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

  const wrapperRef = useRef(null);
  const stageRef = useRef(null);
  const sessionRef = useRef(null);
  const previewRef = useRef(null);
  const frameRef = useRef(null);
  const textInputRef = useRef(null);

  const [width, setWidth] = useState(W);
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);

  const [textEditor, setTextEditor] = useState(null);
  const [textValue, setTextValue] = useState("");

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const observer = new ResizeObserver(entries => {
      setWidth(Math.max(1, entries[0].contentRect.width));
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (textEditor) {
      textInputRef.current?.focus();
    }
  }, [textEditor]);

  const scale =
    Math.min(1, width / W) * editor.zoom;

  function getPoint(e) {
    const position =
      stageRef.current?.getPointerPosition();

    if (!position) return null;

    return [
      position.x / scale,
      position.y / scale,
      e.evt.pointerType === "pen"
        ? Math.max(0.01, e.evt.pressure || 0.5)
        : 0.5,
    ];
  }

  function beginText(obj = null, location = null) {
    const state = latest.current;

    if (obj) {
      setTextEditor({ ...obj, existing: true });
      setTextValue(obj.text);
      return;
    }

    if (!location) return;

    const created = {
      id: uid(),
      type: "text",
      x: location[0],
      y: location[1],
      width: Math.max(80, Math.min(420, W - location[0])),
      fontSize: state.fontSize,
      fontFamily: state.fontFamily,
      bold: state.textBold,
      color: state.color,
      text: "",
      existing: false,
    };

    setTextEditor(created);
    setTextValue("");
  }

  function saveText() {
    if (!textEditor) return;

    const content = textValue.trimEnd();
    const state = latest.current;

    if (content.trim()) {
      const { existing, ...obj } = textEditor;
      const updated = { ...obj, text: content };

      if (existing) state.updateObject(updated);
      else state.add(updated);
    }

    setTextEditor(null);
    setTextValue("");
  }

  function queueDraft(session) {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;

      if (sessionRef.current !== session) return;

      const type = session.mode === "shape"
        ? session.shapeType
        : session.mode;

      const pts = session.points;

      setDraft({
        type,
        points: [...pts],
        ...(type === "ruler" ? {
          x1: pts[0][0],
          y1: pts[0][1],
          x2: pts.at(-1)[0],
          y2: pts.at(-1)[1],
        } : {}),
        color: session.color,
        size: session.size,
        fill: session.fill,
        penType: session.penType,
      });
    });
  }

  function handleDown(e) {
    if (sessionRef.current || textEditor) return;

    const state = latest.current;
    const mode = state.tool;

    if (
      e.evt.button !== undefined &&
      e.evt.button !== 0
    ) return;

    if (mode === "image") {
      if (e.target.getClassName() === "Rect") {
        state.setSelectedImageId(null);
      }
      return;
    }

    const p = getPoint(e);
    if (!p) return;

    if (
      p[0] < 0 || p[0] > W ||
      p[1] < 0 || p[1] > H
    ) return;

    if (mode === "text") {
      beginText(null, p);
      return;
    }

    if (mode === "sticker") {
      state.add({
        id: uid(),
        type: "sticker",
        x: p[0],
        y: p[1],
        width: 90,
        text: state.sticker,
        fontSize: 44,
      });
      return;
    }

    if (
      mode === "move" &&
      state.selectedIds.length === 0
    ) return;

    if (![
      ...DRAWING_TOOLS,
      "eraser",
      "move",
    ].includes(mode)) return;

    const session = {
      pointerId: e.evt.pointerId,
      mode,
      start: p,
      points: [p],
      original: state.objects,
      selectedIds: [...state.selectedIds],
      color: state.color,
      size: mode === "highlighter"
        ? Math.max(14, state.size)
        : state.size,
      penType: mode === "highlighter"
        ? "highlighter"
        : state.penType,
      shapeType: state.shapeType,
      fill: state.shapeFill
        ? state.fillColor
        : undefined,
    };

    sessionRef.current = session;

    try {
      e.evt.target?.setPointerCapture?.(
        e.evt.pointerId
      );
    } catch {
      // Pointer capture may already be managed
    }

    if (mode === "eraser") {
      const next = eraseAt(
        state.objects,
        p,
        12 / scale
      );

      previewRef.current = next;
      setPreview(next);
    } else if (DRAWING_TOOLS.includes(mode)) {
      queueDraft(session);
    }
  }

  function handleMove(e) {
    const session = sessionRef.current;

    if (
      !session ||
      session.pointerId !== e.evt.pointerId
    ) return;

    const p = getPoint(e);
    if (!p) return;

    if (DRAWING_TOOLS.includes(session.mode)) {
      if (
        session.mode === "shape" ||
        session.mode === "ruler"
      ) {
        session.points = [session.start, p];
      } else {
        session.points.push(p);
      }

      queueDraft(session);
      return;
    }

    if (session.mode === "eraser") {
      const next = eraseAt(
        previewRef.current || session.original,
        p,
        12 / scale
      );

      previewRef.current = next;
      setPreview(next);
      return;
    }

    if (session.mode === "move") {
      const dx = p[0] - session.start[0];
      const dy = p[1] - session.start[1];
      const ids = new Set(session.selectedIds);

      const next = session.original.map(obj =>
        ids.has(obj.id) && !obj.locked
          ? moveObject(obj, dx, dy)
          : obj
      );

      previewRef.current = next;
      setPreview(next);
    }
  }

  function handleFinish(e, cancelled = false) {
    const session = sessionRef.current;

    if (
      !session ||
      session.pointerId !== e.evt.pointerId
    ) return;

    const state = latest.current;
    const p = getPoint(e);

    if (!cancelled) {
      if (p && DRAWING_TOOLS.includes(session.mode)) {
        if (
          session.mode === "shape" ||
          session.mode === "ruler"
        ) {
          session.points = [session.start, p];
        } else {
          session.points.push(p);
        }
      }

      if (FREEHAND.includes(session.mode)) {
        const recognized =
          session.mode === "pen" &&
          state.autoShape
            ? recognizeShape(session.points)
            : null;

        state.add({
          id: uid(),
          ...(recognized || {
            type: session.mode,
            points: [...session.points],
          }),
          color: session.color,
          size: session.size,
          penType: session.penType,
          opacity: getPenOpacity(session.penType),
        });
      }

      if (session.mode === "shape") {
        const a = session.points[0];
        const b = session.points.at(-1);

        const distance = Math.hypot(
          a[0] - b[0],
          a[1] - b[1]
        );

        if (distance >= 5) {
          if (session.shapeType === "circle") {
            const radius = distance / 2;

            state.add({
              id: uid(),
              type: "circle",
              x: (a[0] + b[0]) / 2,
              y: (a[1] + b[1]) / 2,
              radius,
              color: session.color,
              size: session.size,
              fill: session.fill,
            });
          } else {
            state.add({
              id: uid(),
              type: session.shapeType,
              points: [...session.points],
              color: session.color,
              size: session.size,
              fill: session.fill,
            });
          }
        }
      }

      if (session.mode === "ruler") {
        const a = session.points[0];
        const b = session.points.at(-1);

        if (
          Math.hypot(b[0] - a[0], b[1] - a[1]) > 8
        ) {
          state.add({
            id: uid(),
            type: "ruler",
            x1: a[0],
            y1: a[1],
            x2: b[0],
            y2: b[1],
            color: session.color,
            size: 2,
          });
        }
      }

      if (
        session.mode === "lasso" &&
        session.points.length > 2
      ) {
        const selected = state.objects
          .filter(obj =>
            !obj.locked &&
            pointInside(
              getObjectCenter(obj),
              session.points
            )
          )
          .map(obj => obj.id);

        state.setSelectedIds(selected);

        if (selected.length) {
          state.setTool("move");
        }
      }

      if (
        ["eraser", "move"].includes(session.mode)
      ) {
        const next = previewRef.current;

        if (
          next &&
          JSON.stringify(next) !==
            JSON.stringify(session.original)
        ) {
          state.replace(next);
        }
      }
    }

    sessionRef.current = null;
    previewRef.current = null;

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    setDraft(null);
    setPreview(null);
  }

  useEffect(() => {
    if (!["move", "lasso"].includes(editor.tool)) {
      editor.setSelectedIds([]);
    }
  }, [editor.tool]);

  const objects = preview || editor.objects;

  return (
    <div
      ref={wrapperRef}
      className="w-full"
    >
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
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleFinish}
          onPointerCancel={e => handleFinish(e, true)}
          style={{ touchAction: "none" }}
        >
          <Layer>
            <PaperBackground template={template}/>

            {objects.map(obj =>
              obj.type === "image" ? (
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
                <RenderObject
                  key={obj.id}
                  obj={obj}
                  allowTextEdit={
                    editor.tool === "text" &&
                    !textEditor &&
                    obj.type === "text"
                  }
                  onTextSelect={beginText}
                />
              )
            )}

            {draft?.type === "lasso" ? (
              <Line
                points={draft.points.flatMap(
                  p => p.slice(0, 2)
                )}
                stroke="#6366f1"
                strokeWidth={2}
                dash={[7, 5]}
                closed
                listening={false}
              />
            ) : draft && (
              <RenderObject obj={draft}/>
            )}
          </Layer>
        </Stage>

        {/* Actual textarea ON the notebook page */}
        {textEditor && (
          <textarea
            ref={textInputRef}
            value={textValue}
            onChange={e => setTextValue(e.target.value)}
            onBlur={saveText}
            onKeyDown={e => {
              if (
                (e.ctrlKey || e.metaKey) &&
                e.key === "Enter"
              ) {
                e.preventDefault();
                saveText();
              }

              if (e.key === "Escape") {
                e.preventDefault();
                setTextEditor(null);
              }
            }}
            placeholder="Write your notes here..."
            style={{
              position: "absolute",
              left: textEditor.x * scale,
              top: textEditor.y * scale,
              width: textEditor.width * scale,
              minHeight: Math.max(
                90, textEditor.fontSize * 3
              ) * scale,
              fontSize: textEditor.fontSize * scale,
              fontFamily: textEditor.fontFamily,
              fontWeight: textEditor.bold ? 700 : 400,
              color: textEditor.color,
              lineHeight: 1.3,
              resize: "both",
              overflow: "auto",
              background: "rgba(255,255,255,0.92)",
              border: "1px dashed #6366f1",
              borderRadius: 4,
              outline: "none",
              padding: 4,
              zIndex: 10,
            }}
          />
        )}
      </div>
    </div>
  );
}
