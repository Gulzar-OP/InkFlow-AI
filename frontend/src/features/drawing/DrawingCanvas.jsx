
import { useEffect, useRef, useState } from "react";

import {
  Stage, Layer, Rect, Line, Circle, Ellipse,
  Arrow, Path, Text, Group, Transformer,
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

import {
  SHAPE_TYPES,
  getShapeGeometry,
  flatShapePoints,
} from "./shapeGeometry";

import PaperBackground from "../../components/notebook/PaperBackground";
import EditableImage from "../images/EditableImage";
import EditableTextBox from "./EditableTextBox";

const uid = () => crypto.randomUUID();

const DRAW_TOOLS = [
  "pen", "highlighter", "shape", "lasso", "ruler"
];

function isShape(obj) {
  return SHAPE_TYPES.has(obj.type);
}

function getShapeCenter(obj) {
  if (obj.type === "circle") {
    return [obj.x, obj.y];
  }

  const points = obj.points || [];
  if (!points.length) return [0, 0];

  const a = points[0];
  const b = points.at(-1);

  return [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
}

function getTransform(obj) {
  return {
    dx: obj.transform?.dx || 0,
    dy: obj.transform?.dy || 0,
    scaleX: obj.transform?.scaleX ?? 1,
    scaleY: obj.transform?.scaleY ?? 1,
    rotation: obj.transform?.rotation || 0,
  };
}

function pointInside([x, y], polygon) {
  let inside = false;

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

function objectCenter(obj) {
  if (isShape(obj)) {
    const [x, y] = getShapeCenter(obj);
    const t = getTransform(obj);

    return [x + t.dx, y + t.dy];
  }

  if (["image", "text", "sticker"].includes(obj.type)) {
    return [obj.x, obj.y];
  }

  if (obj.type === "ruler") {
    return [
      (obj.x1 + obj.x2) / 2,
      (obj.y1 + obj.y2) / 2,
    ];
  }

  const points = obj.points || [];

  if (!points.length) return [0, 0];

  return [
    points.reduce((sum, p) => sum + p[0], 0) /
      points.length,
    points.reduce((sum, p) => sum + p[1], 0) /
      points.length,
  ];
}

function translateObject(obj, dx, dy) {
  if (isShape(obj)) {
    const t = getTransform(obj);

    return {
      ...obj,
      transform: {
        ...t,
        dx: t.dx + dx,
        dy: t.dy + dy,
      },
    };
  }

  if (obj.type === "ruler") {
    return {
      ...obj,
      x1: obj.x1 + dx,
      y1: obj.y1 + dy,
      x2: obj.x2 + dx,
      y2: obj.y2 + dy,
    };
  }

  if (Array.isArray(obj.points)) {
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

function eraseAt(objects, point, radius) {
  let changed = false;

  const next = objects.flatMap(obj => {
    if (obj.locked || obj.type === "image") {
      return [obj];
    }

    const threshold = radius + (obj.size || 3) / 2;

    if (isShape(obj)) {
      const [x, y] = objectCenter(obj);
      const t = getTransform(obj);

      const g = obj.type === "circle"
        ? {
            rx: obj.radius,
            ry: obj.radius,
          }
        : getShapeGeometry(obj);

      const rx = Math.max(8, g.rx * Math.abs(t.scaleX));
      const ry = Math.max(8, g.ry * Math.abs(t.scaleY));

      // Prototype: object-level eraser via approximate bounds.
      const hit =
        Math.abs(point[0] - x) <= rx + threshold &&
        Math.abs(point[1] - y) <= ry + threshold;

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
        point,
        p,
        points[i + 1] || p
      ) <= threshold
    );

    if (!hit) return [obj];

    if (!["pen", "highlighter"].includes(obj.type)) {
      changed = true;
      return [];
    }

    // Partial eraser for freehand strokes.
    const sampled = [points[0]];

    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];

      const length = Math.hypot(
        b[0] - a[0],
        b[1] - a[1]
      );

      const steps = Math.max(1, Math.ceil(length / 3));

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

    const parts = [];
    let part = [];
    let removed = false;

    for (const p of sampled) {
      const near =
        Math.hypot(
          p[0] - point[0],
          p[1] - point[1]
        ) <= threshold;

      if (near) {
        removed = true;

        if (part.length) parts.push(part);
        part = [];
      } else {
        part.push(p);
      }
    }

    if (part.length) parts.push(part);
    if (!removed) return [obj];

    changed = true;

    return parts.map(points => ({
      ...obj,
      id: uid(),
      points,
    }));
  });

  return changed ? next : objects;
}

function ShapeNode({ obj, interactive = false }) {
  const style = {
    stroke: obj.color || "#1e293b",
    strokeWidth: obj.size || 3,
    fill: obj.fill || undefined,
    listening: interactive,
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

    if (["rectangle", "rounded-rectangle"].includes(
      obj.type
    )) {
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
      return (
        <Arrow
          points={flatShapePoints(g)}
          pointerLength={14}
          pointerWidth={12}
          pointerAtBeginning={
            obj.type === "double-arrow"
          }
          pointerAtEnding
          {...style}
          fill={obj.color || "#1e293b"}
        />
      );
    }

    if (obj.type === "cross") {
      return (
        <Group listening={interactive}>
          <Line
            points={[
              g.x, g.y,
              g.x + g.width, g.y + g.height,
            ]}
            {...style}
          />
          <Line
            points={[
              g.x + g.width, g.y,
              g.x, g.y + g.height,
            ]}
            {...style}
          />
        </Group>
      );
    }

    if (["database", "cylinder"].includes(obj.type)) {
      return (
        <Group listening={interactive}>
          <Rect
            x={g.x}
            y={g.y + g.height * 0.13}
            width={g.width}
            height={g.height * 0.74}
            {...style}
          />

          {[0.13, 0.87].map(value => (
            <Ellipse
              key={value}
              x={g.cx}
              y={g.y + g.height * value}
              radiusX={g.rx}
              radiusY={g.height * 0.13}
              {...style}
            />
          ))}

          {obj.type === "database" && (
            <Ellipse
              x={g.cx}
              y={g.cy}
              radiusX={g.rx}
              radiusY={g.height * 0.13}
              stroke={style.stroke}
              strokeWidth={style.strokeWidth}
              listening={interactive}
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
          points={[
            obj.x1, obj.y1,
            obj.x2, obj.y2,
          ]}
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
        text={obj.text || "⭐"}
        width={obj.width || 90}
        fontSize={obj.fontSize || 44}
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
      fill={obj.color || "#1e293b"}
      opacity={
        obj.opacity ?? getPenOpacity(penType)
      }
      listening={false}
      perfectDrawEnabled={false}
    />
  );
}

function EditableShape({
  object,
  selected,
  enabled,
  onSelect,
  onChange,
}) {
  const groupRef = useRef(null);
  const transformerRef = useRef(null);

  const [cx, cy] = getShapeCenter(object);
  const transform = getTransform(object);

  useEffect(() => {
    const tr = transformerRef.current;

    if (!tr) return;

    tr.nodes(
      selected && enabled && groupRef.current
        ? [groupRef.current]
        : []
    );

    tr.getLayer()?.batchDraw();
  }, [selected, enabled, object]);

  function saveTransform(node) {
    onChange({
      ...object,
      transform: {
        dx: node.x() - cx,
        dy: node.y() - cy,
        scaleX: node.scaleX(),
        scaleY: node.scaleY(),
        rotation: node.rotation(),
      },
    });
  }

  return (
    <>
      <Group
        ref={groupRef}
        x={cx + transform.dx}
        y={cy + transform.dy}
        offsetX={cx}
        offsetY={cy}
        scaleX={transform.scaleX}
        scaleY={transform.scaleY}
        rotation={transform.rotation}
        draggable={enabled}
        listening={enabled}
        onPointerDown={event => {
          if (!enabled) return;
          event.cancelBubble = true;
          onSelect(object.id);
        }}
        onClick={event => {
          if (!enabled) return;
          event.cancelBubble = true;
          onSelect(object.id);
        }}
        onTap={event => {
          if (!enabled) return;
          event.cancelBubble = true;
          onSelect(object.id);
        }}
        onDragEnd={event => {
          saveTransform(event.target);
        }}
        onTransformEnd={() => {
          saveTransform(groupRef.current);
        }}
      >
        <ShapeNode obj={object} interactive={enabled}/>
      </Group>

      {selected && enabled && (
        <Transformer
          ref={transformerRef}
          rotateEnabled
          resizeEnabled
          flipEnabled={false}
          keepRatio={false}
          rotateAnchorOffset={28}
          rotationSnaps={[0, 45, 90, 135, 180, 270]}
          rotationSnapTolerance={5}
          borderStroke="#6366f1"
          borderStrokeWidth={1.5}
          anchorSize={10}
          anchorCornerRadius={2}
          anchorStroke="#6366f1"
          anchorFill="#ffffff"
          enabledAnchors={[
            "top-left",
            "top-center",
            "top-right",
            "middle-left",
            "middle-right",
            "bottom-left",
            "bottom-center",
            "bottom-right",
          ]}
          boundBoxFunc={(oldBox, newBox) => {
            if (
              Math.abs(newBox.width) < 15 ||
              Math.abs(newBox.height) < 15
            ) {
              return oldBox;
            }

            return newBox;
          }}
        />
      )}
    </>
  );
}

export default function DrawingCanvas({
  template = "blank",
  exportRef,
}) {
  const editor = useEditor();
  const latestRef = useRef(editor);
  latestRef.current = editor;

  const wrapperRef = useRef(null);
  const stageRef = useRef(null);
  const sessionRef = useRef(null);
  const previewRef = useRef(null);
  const frameRef = useRef(null);
  const textareaRef = useRef(null);
  const editingRef = useRef(null);
  const textValueRef = useRef("");

  const [availableWidth, setAvailableWidth] =
    useState(W);

  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);

  const [selectedShapeId, setSelectedShapeId] =
    useState(null);

  const [selectedTextId, setSelectedTextId] =
    useState(null);

  const [textSession, setTextSession] =
    useState(null);

  const [textValue, setTextValue] = useState("");

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const observer = new ResizeObserver(entries => {
      setAvailableWidth(
        Math.max(1, entries[0].contentRect.width)
      );
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!textSession) return;

    const frame = requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [textSession?.id]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!["shape", "move"].includes(editor.tool)) {
      setSelectedShapeId(null);
    }
  }, [editor.tool]);

  const scale =
    Math.min(1, availableWidth / W) * editor.zoom;

  const selectedShape = editor.objects.find(
    obj => obj.id === selectedShapeId && isShape(obj)
  );

  function getPoint(e) {
    const pos =
      stageRef.current?.getPointerPosition();

    if (!pos) return null;

    return [
      pos.x / scale,
      pos.y / scale,
      e.evt.pointerType === "pen"
        ? Math.max(0.01, e.evt.pressure || 0.5)
        : 0.5,
    ];
  }

  function openText(point, existing = null) {
    if (editingRef.current) return;

    const state = latestRef.current;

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

      if (existing) {
        latestRef.current.updateObject(updated);
      } else {
        latestRef.current.add(updated);
      }
    }

    setTextSession(null);
    setTextValue("");
    textValueRef.current = "";
  }

  function queueDraft(session) {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;

      if (sessionRef.current !== session) return;

      const type = session.mode === "shape"
        ? session.shapeType
        : session.mode;

      const a = session.points[0];
      const b = session.points.at(-1);

      setDraft({
        id: "draft",
        type,
        points: [...session.points],
        color: session.color,
        size: session.size,
        fill: session.fill,
        penType: session.penType,

        ...(type === "circle" ? {
          x: (a[0] + b[0]) / 2,
          y: (a[1] + b[1]) / 2,
          radius: Math.hypot(
            b[0] - a[0],
            b[1] - a[1]
          ) / 2,
        } : {}),

        ...(type === "ruler" ? {
          x1: a[0],
          y1: a[1],
          x2: b[0],
          y2: b[1],
        } : {}),
      });
    });
  }

  function handleDown(e) {
    if (sessionRef.current || editingRef.current) {
      return;
    }

    const state = latestRef.current;
    const mode = state.tool;

    if (
      e.evt.button !== undefined &&
      e.evt.button !== 0
    ) return;

    if (mode === "image") {
      if (
        e.target === e.target.getStage() ||
        e.target.getClassName() === "Rect"
      ) {
        state.setSelectedImageId(null);
      }
      return;
    }

    const point = getPoint(e);
    if (!point) return;

    if (
      point[0] < 0 || point[0] > W ||
      point[1] < 0 || point[1] > H
    ) return;

    if (mode === "shape" || mode === "move") {
      setSelectedShapeId(null);
    }

    if (mode === "text") {
      openText(point);
      return;
    }

    if (mode === "sticker") {
      state.add({
        id: uid(),
        type: "sticker",
        x: point[0],
        y: point[1],
        width: 90,
        fontSize: 44,
        text: state.sticker,
      });
      return;
    }

    if (
      mode === "move" &&
      !state.selectedIds.length
    ) return;

    if (![
      ...DRAW_TOOLS,
      "eraser",
      "move",
    ].includes(mode)) return;

    const session = {
      pointerId: e.evt.pointerId,
      mode,
      points: [point],
      start: point,
      original: state.objects,
      selectedIds: [...state.selectedIds],
      color: state.color,
      size: state.size,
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
      // Pointer capture support differs by browser.
    }

    if (mode === "eraser") {
      const result = eraseAt(
        state.objects,
        point,
        12 / scale
      );

      previewRef.current = result;
      setPreview(result);
    } else if (DRAW_TOOLS.includes(mode)) {
      queueDraft(session);
    }
  }

  function handleMove(e) {
    const session = sessionRef.current;

    if (
      !session ||
      session.pointerId !== e.evt.pointerId
    ) return;

    const point = getPoint(e);
    if (!point) return;

    if (DRAW_TOOLS.includes(session.mode)) {
      if (
        session.mode === "shape" ||
        session.mode === "ruler"
      ) {
        session.points = [session.start, point];
      } else {
        session.points.push(point);
      }

      queueDraft(session);
      return;
    }

    if (session.mode === "eraser") {
      const result = eraseAt(
        previewRef.current || session.original,
        point,
        12 / scale
      );

      previewRef.current = result;
      setPreview(result);
    }

    if (session.mode === "move") {
      const dx = point[0] - session.start[0];
      const dy = point[1] - session.start[1];

      const ids = new Set(session.selectedIds);

      const result = session.original.map(obj =>
        ids.has(obj.id) && !obj.locked
          ? translateObject(obj, dx, dy)
          : obj
      );

      previewRef.current = result;
      setPreview(result);
    }
  }

  function handleFinish(e, cancelled = false) {
    const session = sessionRef.current;

    if (
      !session ||
      session.pointerId !== e.evt.pointerId
    ) return;

    const state = latestRef.current;
    const point = getPoint(e);

    if (!cancelled) {
      if (point && DRAW_TOOLS.includes(session.mode)) {
        if (
          session.mode === "shape" ||
          session.mode === "ruler"
        ) {
          session.points = [session.start, point];
        } else {
          session.points.push(point);
        }
      }

      if (
        session.mode === "pen" ||
        session.mode === "highlighter"
      ) {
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
          b[0] - a[0],
          b[1] - a[1]
        );

        if (distance >= 5) {
          const obj = {
            id: uid(),
            type: session.shapeType,
            points: [...session.points],
            color: session.color,
            size: session.size,
            fill: session.fill,
          };

          if (session.shapeType === "circle") {
            obj.x = (a[0] + b[0]) / 2;
            obj.y = (a[1] + b[1]) / 2;
            obj.radius = distance / 2;
          }

          state.add(obj);
          setSelectedShapeId(obj.id);
        }
      }

      if (session.mode === "ruler") {
        const a = session.points[0];
        const b = session.points.at(-1);

        if (
          Math.hypot(
            b[0] - a[0],
            b[1] - a[1]
          ) > 8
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
        session.points.length >= 3
      ) {
        const ids = state.objects
          .filter(obj =>
            !obj.locked &&
            pointInside(
              objectCenter(obj),
              session.points
            )
          )
          .map(obj => obj.id);

        state.setSelectedIds(ids);

        if (ids.length) {
          state.setTool("move");
        }
      }

      if (
        ["eraser", "move"].includes(session.mode) &&
        previewRef.current &&
        JSON.stringify(previewRef.current) !==
          JSON.stringify(session.original)
      ) {
        state.replace(previewRef.current);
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

  const displayedObjects =
    preview || editor.objects;

  return (
    <div ref={wrapperRef} className="w-full">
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

            if (exportRef) {
              exportRef.current = node;
            }
          }}
          width={W * scale}
          height={H * scale}
          scaleX={scale}
          scaleY={scale}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleFinish}
          onPointerCancel={e =>
            handleFinish(e, true)
          }
          style={{ touchAction: "none" }}
        >
          <Layer>
            <PaperBackground template={template}/>

            {displayedObjects.map(obj => {
              if (obj.type === "image") {
                return (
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
                );
              }

              if (obj.type === "text") {
                return (
                  <EditableTextBox
                    key={obj.id}
                    object={obj}
                    selected={
                      selectedTextId === obj.id &&
                      !textSession
                    }
                    editable={
                      !textSession &&
                      ["text", "move"].includes(
                        editor.tool
                      )
                    }
                    onSelect={setSelectedTextId}
                    onEdit={existing =>
                      openText(null, existing)
                    }
                    onChange={editor.updateObject}
                  />
                );
              }

              if (isShape(obj)) {
                return (
                  <EditableShape
                    key={obj.id}
                    object={obj}
                    selected={
                      selectedShapeId === obj.id
                    }
                    enabled={
                      editor.tool === "shape" ||
                      editor.tool === "move"
                    }
                    onSelect={setSelectedShapeId}
                    onChange={editor.updateObject}
                  />
                );
              }

              return (
                <ShapeNode
                  key={obj.id}
                  obj={obj}
                />
              );
            })}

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
            ) : draft ? (
              <ShapeNode obj={draft}/>
            ) : null}
          </Layer>
        </Stage>

        {/* Shape quick actions */}
        {selectedShape && !textSession && (
          <div
            className="absolute z-40 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-white p-2 shadow-lg"
            style={{
              left: 8,
              top: 8,
            }}
          >
            <span className="px-2 text-xs font-medium capitalize">
              {selectedShape.type.replaceAll("-", " ")}
            </span>

            <button
              type="button"
              onClick={() => {
                const original = selectedShape;
                const copy = structuredClone(original);

                copy.id = uid();

                const t = getTransform(copy);

                copy.transform = {
                  ...t,
                  dx: t.dx + 25,
                  dy: t.dy + 25,
                };

                editor.add(copy);
                setSelectedShapeId(copy.id);
              }}
              className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs text-indigo-700"
            >
              Duplicate
            </button>

            <button
              type="button"
              onClick={() => {
                editor.deleteObject(selectedShape.id);
                setSelectedShapeId(null);
              }}
              className="rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-600"
            >
              Delete
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedShapeId(null)
              }
              className="rounded-lg px-2 py-1.5 text-xs"
            >
              Done
            </button>
          </div>
        )}

        {/* Text editor stays on the notebook page */}
        {textSession && (
          <div
            className="absolute z-50"
            style={{
              left: textSession.x * scale,
              top: textSession.y * scale,
              width: Math.max(
                80,
                Math.min(
                  textSession.width,
                  W - textSession.x
                ) * scale
              ),
            }}
            onPointerDown={e =>
              e.stopPropagation()
            }
          >
            <textarea
              ref={textareaRef}
              value={textValue}
              rows={4}
              onChange={e => {
                textValueRef.current = e.target.value;
                setTextValue(e.target.value);
              }}
              onKeyDown={e => {
                if (
                  (e.metaKey || e.ctrlKey) &&
                  e.key === "Enter"
                ) {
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
                fontWeight: textSession.bold ? 700 : 400,
                color: textSession.color,
                lineHeight: 1.3,
              }}
            />

            <div className="flex gap-2 rounded-b-md bg-white p-2 shadow">
              <button
                type="button"
                onClick={() => finishText(true)}
                className="rounded bg-indigo-600 px-3 py-1.5 text-xs text-white"
              >
                Save
              </button>

              <button
                type="button"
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
