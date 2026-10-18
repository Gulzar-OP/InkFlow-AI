
import { useEffect, useRef, useState } from "react";

import {
  Stage, Layer, Line, Path, Text, Group,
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

import EditableShape, {
  ShapeVisual,
} from "./EditableShape";

import {
  isEditableShape,
  getShapeCenter,
  getShapePosition,
  getTransform,
  findAlignmentGuides,
  translateShape,
  GRID_SIZE,
} from "./shapeEditorUtils";

import EditableTextBox from "./EditableTextBox";
import PaperBackground from "../../components/notebook/PaperBackground";
import EditableImage from "../images/EditableImage";
import ShapeArrangePanel from "../../components/editor/ShapeArrangePanel";

const uid = () => crypto.randomUUID();

const DRAW_TOOLS = [
  "pen", "highlighter", "shape", "ruler", "lasso"
];

function pointInside([x, y], points) {
  let result = false;

  for (
    let i = 0, j = points.length - 1;
    i < points.length;
    j = i++
  ) {
    const a = points[i];
    const b = points[j];

    if (
      (a[1] > y) !== (b[1] > y) &&
      x < (b[0] - a[0]) * (y - a[1]) /
        ((b[1] - a[1]) || 0.00001) + a[0]
    ) {
      result = !result;
    }
  }

  return result;
}

function objectCenter(obj) {
  if (isEditableShape(obj)) {
    const [cx, cy] = getShapeCenter(obj);
    const t = getTransform(obj);
    return [cx + t.dx, cy + t.dy];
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
    points.reduce((s, p) => s + p[0], 0) / points.length,
    points.reduce((s, p) => s + p[1], 0) / points.length,
  ];
}

function translate(obj, dx, dy) {
  if (isEditableShape(obj)) {
    return translateShape(obj, dx, dy);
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

function eraseAt(objects, location, radius) {
  let changed = false;

  const next = objects.flatMap(obj => {
    if (obj.locked || obj.type === "image") return [obj];

    const thickness = radius + (obj.size || 3) / 2;

    if (isEditableShape(obj)) {
      const [cx, cy] = objectCenter(obj);

      let halfWidth = 20;
      let halfHeight = 20;

      if (obj.type === "circle") {
        halfWidth = obj.radius;
        halfHeight = obj.radius;
      } else if (obj.points?.length) {
        const a = obj.points[0];
        const b = obj.points.at(-1);
        halfWidth = Math.abs(b[0] - a[0]) / 2;
        halfHeight = Math.abs(b[1] - a[1]) / 2;
      }

      const t = getTransform(obj);

      // Conservative broad hitbox for rotated shapes
      const boxRadius = Math.hypot(
        halfWidth * t.scaleX,
        halfHeight * t.scaleY
      );

      const hit =
        Math.hypot(
          location[0] - cx,
          location[1] - cy
        ) <= boxRadius + thickness;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    if (["text", "sticker"].includes(obj.type)) {
      const hit =
        location[0] >= obj.x - thickness &&
        location[0] <= obj.x + (obj.width || 350) + thickness &&
        location[1] >= obj.y - thickness &&
        location[1] <= obj.y + (obj.fontSize || 26) * 4;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    if (obj.type === "ruler") {
      const hit = distanceToSegment(
        location,
        [obj.x1, obj.y1],
        [obj.x2, obj.y2]
      ) <= thickness;

      if (hit) changed = true;
      return hit ? [] : [obj];
    }

    const points = obj.points || [];
    if (!points.length) return [obj];

    const hit = points.some((p, i) =>
      distanceToSegment(
        location,
        p,
        points[i + 1] || p
      ) <= thickness
    );

    if (!hit) return [obj];

    if (!["pen", "highlighter"].includes(obj.type)) {
      changed = true;
      return [];
    }

    // Split pen strokes at sampled eraser intersection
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

    const pieces = [];
    let fragment = [];
    let removed = false;

    for (const p of sampled) {
      const near =
        Math.hypot(
          p[0] - location[0],
          p[1] - location[1]
        ) <= thickness;

      if (near) {
        removed = true;

        if (fragment.length) pieces.push(fragment);
        fragment = [];
      } else {
        fragment.push(p);
      }
    }

    if (fragment.length) pieces.push(fragment);

    if (!removed) return [obj];

    changed = true;

    return pieces.map(part => ({
      ...obj,
      id: uid(),
      points: part,
    }));
  });

  return changed ? next : objects;
}

function OtherObject({ obj }) {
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
  const rafRef = useRef(null);
  const editingRef = useRef(null);
  const inputRef = useRef(null);
  const textValueRef = useRef("");
  const dragRef = useRef(null);

  const [width, setWidth] = useState(W);
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);

  const [textSession, setTextSession] = useState(null);
  const [textValue, setTextValue] = useState("");
  const [selectedTextId, setSelectedTextId] = useState(null);

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [guides, setGuides] = useState({
    x: null,
    y: null,
  });

  useEffect(() => {
    if (!wrapperRef.current) return;

    const observer = new ResizeObserver(entries => {
      setWidth(
        Math.max(1, entries[0].contentRect.width)
      );
    });

    observer.observe(wrapperRef.current);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!textSession) return;

    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [textSession?.id]);

  useEffect(() => () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
  }, []);

  const scale =
    Math.min(1, width / W) * editor.zoom;

  const selectedShapeIds = editor.selectedIds.filter(
    id => editor.objects.some(
      obj => obj.id === id && isEditableShape(obj)
    )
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
          x: Math.max(0, Math.min(W - 100, point[0])),
          y: Math.max(0, Math.min(H - 40, point[1])),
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

  function selectShape(id, additive = false) {
    const current = latestRef.current.selectedIds;

    if (additive) {
      latestRef.current.setSelectedIds(
        current.includes(id)
          ? current.filter(value => value !== id)
          : [...current, id]
      );
    } else if (!current.includes(id)) {
      latestRef.current.setSelectedIds([id]);
    }
  }

  function startShapeDrag(id, position) {
    const state = latestRef.current;
    const selected = state.selectedIds.includes(id)
      ? [...state.selectedIds]
      : [id];

    if (!state.selectedIds.includes(id)) {
      state.setSelectedIds(selected);
    }

    dragRef.current = {
      id,
      start: position,
      original: state.objects,
      selected,
      last: position,
    };
  }

  function moveShapeDrag(id, position) {
    const active = dragRef.current;
    if (!active || active.id !== id) return;

    const others = active.original
      .filter(obj =>
        isEditableShape(obj) &&
        !active.selected.includes(obj.id)
      )
      .map(obj => getShapePosition(obj));

    const alignment = findAlignmentGuides(
      position,
      others,
      6 / Math.max(scale, 0.1)
    );

    let x = position.x;
    let y = position.y;

    if (alignment.x !== null) {
      x = alignment.snappedX;
    }

    if (alignment.y !== null) {
      y = alignment.snappedY;
    }

    setGuides({
      x: alignment.x,
      y: alignment.y,
    });

    active.last = { x, y };

    const dx = x - active.start.x;
    const dy = y - active.start.y;

    previewRef.current = active.original.map(obj =>
      active.selected.includes(obj.id)
        ? translate(obj, dx, dy)
        : obj
    );

    setPreview(previewRef.current);
  }

  function endShapeDrag(id, position) {
    const active = dragRef.current;
    if (!active || active.id !== id) return;

    // Preserve alignment snapping when present; otherwise
    // use the shape's final grid-snapped position.
    const aligned = guides.x !== null || guides.y !== null;
    const finalPos = aligned ? active.last : position;

    const dx = finalPos.x - active.start.x;
    const dy = finalPos.y - active.start.y;

    const next = active.original.map(obj =>
      active.selected.includes(obj.id)
        ? translate(obj, dx, dy)
        : obj
    );

    latestRef.current.replace(next);

    dragRef.current = null;
    previewRef.current = null;
    setPreview(null);
    setGuides({ x: null, y: null });
  }

  function duplicateSelected() {
    const state = latestRef.current;
    const ids = new Set(state.selectedIds);

    const copies = state.objects
      .filter(obj =>
        ids.has(obj.id) && isEditableShape(obj)
      )
      .map(obj => ({
        ...translate(obj, 25, 25),
        id: uid(),
      }));

    if (!copies.length) return;

    state.replace([
      ...state.objects,
      ...copies,
    ]);

    state.setSelectedIds(
      copies.map(obj => obj.id)
    );
  }

  function queueDraft(s) {
    if (rafRef.current !== null) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (sessionRef.current !== s) return;

      const type =
        s.mode === "shape" ? s.shapeType : s.mode;

      const a = s.points[0];
      const b = s.points.at(-1);

      setDraft({
        type,
        points: [...s.points],
        color: s.color,
        size: s.size,
        fill: s.fill,
        penType: s.penType,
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
    if (
      sessionRef.current ||
      editingRef.current
    ) return;

    const state = latestRef.current;
    const mode = state.tool;

    if (
      e.evt.button !== undefined &&
      e.evt.button !== 0
    ) return;

    if (mode === "image") {
      if (e.target === e.target.getStage()) {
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

    if (mode === "shape" || mode === "move") {
      // A blank-area click clears shape selection.
      state.setSelectedIds([]);

      if (mode === "move") return;
    }

    if (![
      ...DRAW_TOOLS,
      "eraser", "move",
    ].includes(mode)) return;

    const s = {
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

    sessionRef.current = s;

    try {
      e.evt.target?.setPointerCapture?.(
        e.evt.pointerId
      );
    } catch {
      // Not every browser exposes pointer capture here.
    }

    if (mode === "eraser") {
      const next = eraseAt(
        state.objects,
        point,
        12 / scale
      );

      previewRef.current = next;
      setPreview(next);
    } else if (DRAW_TOOLS.includes(mode)) {
      queueDraft(s);
    }
  }

  function handleMove(e) {
    const s = sessionRef.current;

    if (!s || s.pointerId !== e.evt.pointerId) {
      return;
    }

    const point = getPoint(e);
    if (!point) return;

    if (DRAW_TOOLS.includes(s.mode)) {
      if (["shape", "ruler"].includes(s.mode)) {
        s.points = [s.start, point];
      } else {
        s.points.push(point);
      }

      queueDraft(s);
      return;
    }

    if (s.mode === "eraser") {
      const next = eraseAt(
        previewRef.current || s.original,
        point,
        12 / scale
      );

      previewRef.current = next;
      setPreview(next);
    }
  }

  function handleFinish(e, cancelled = false) {
    const s = sessionRef.current;

    if (!s || s.pointerId !== e.evt.pointerId) {
      return;
    }

    const state = latestRef.current;
    const point = getPoint(e);

    if (!cancelled) {
      if (point && DRAW_TOOLS.includes(s.mode)) {
        if (["shape", "ruler"].includes(s.mode)) {
          s.points = [s.start, point];
        } else {
          s.points.push(point);
        }
      }

      if (["pen", "highlighter"].includes(s.mode)) {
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
          color: s.color,
          size: s.size,
          penType: s.penType,
          opacity: getPenOpacity(s.penType),
        });
      }

      if (s.mode === "shape") {
        const a = s.points[0];
        const b = s.points.at(-1);

        const length = Math.hypot(
          b[0] - a[0], b[1] - a[1]
        );

        if (length >= 5) {
          const obj = {
            id: uid(),
            type: s.shapeType,
            points: [...s.points],
            color: s.color,
            size: s.size,
            fill: s.fill,
          };

          if (s.shapeType === "circle") {
            obj.x = (a[0] + b[0]) / 2;
            obj.y = (a[1] + b[1]) / 2;
            obj.radius = length / 2;
          }

          state.add(obj);
          state.setSelectedIds([obj.id]);
        }
      }

      if (s.mode === "ruler") {
        const a = s.points[0];
        const b = s.points.at(-1);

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
            color: s.color,
            size: 2,
          });
        }
      }

      if (
        s.mode === "lasso" &&
        s.points.length >= 3
      ) {
        const ids = state.objects
          .filter(obj =>
            !obj.locked &&
            pointInside(
              objectCenter(obj),
              s.points
            )
          )
          .map(obj => obj.id);

        state.setSelectedIds(ids);

        if (ids.length) {
          state.setTool("move");
        }
      }

      if (
        s.mode === "eraser" &&
        previewRef.current &&
        previewRef.current !== s.original
      ) {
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
            if (exportRef) exportRef.current = node;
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

              if (isEditableShape(obj)) {
                return (
                  <EditableShape
                    key={obj.id}
                    object={obj}
                    selected={
                      selectedShapeIds.includes(obj.id)
                    }
                    enabled={
                      editor.tool === "shape" ||
                      editor.tool === "move"
                    }
                    showTransformer={
                      selectedShapeIds.length === 1 &&
                      selectedShapeIds[0] === obj.id &&
                      ["shape", "move"].includes(editor.tool)
                    }
                    onSelect={selectShape}
                    onChange={editor.updateObject}
                    onDragStart={startShapeDrag}
                    onDragMove={moveShapeDrag}
                    onDragEnd={endShapeDrag}
                    snapEnabled={snapEnabled}
                    gridSize={GRID_SIZE}
                  />
                );
              }

              return (
                <OtherObject
                  key={obj.id}
                  obj={obj}
                />
              );
            })}

            {guides.x !== null && (
              <Line
                points={[
                  guides.x, 0,
                  guides.x, H,
                ]}
                stroke="#10b981"
                strokeWidth={1.5}
                dash={[6, 4]}
                listening={false}
              />
            )}

            {guides.y !== null && (
              <Line
                points={[
                  0, guides.y,
                  W, guides.y,
                ]}
                stroke="#10b981"
                strokeWidth={1.5}
                dash={[6, 4]}
                listening={false}
              />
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
            ) : draft && isEditableShape(draft) ? (
              <ShapeVisual object={draft}/>
            ) : draft ? (
              <OtherObject obj={draft}/>
            ) : null}
          </Layer>
        </Stage>

        {selectedShapeIds.length > 0 && !textSession && (
          <div className="absolute left-2 top-2 z-40">
            <ShapeArrangePanel
              snapEnabled={snapEnabled}
              setSnapEnabled={setSnapEnabled}
              onDuplicate={duplicateSelected}
              onClose={() =>
                editor.setSelectedIds([])
              }
            />
          </div>
        )}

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
              ref={inputRef}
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
