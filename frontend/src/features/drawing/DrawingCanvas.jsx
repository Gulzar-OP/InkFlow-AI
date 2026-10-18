
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Stage,
  Layer,
  Rect,
  Path,
  Line,
  Circle,
} from "react-konva";

import { useEditor } from "../../context/EditorContext";
import {
  PAGE_WIDTH as W,
  PAGE_HEIGHT as H,
  getStrokePath,
  distanceToSegment,
} from "./StrokeUtils";

import { recognizeShape } from "./shapeUtils";
import EditableImage from "../images/EditableImage";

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

    const intersects =
      (a[1] > y) !== (b[1] > y) &&
      x <
        ((b[0] - a[0]) * (y - a[1])) /
          ((b[1] - a[1]) || 0.00001) +
          a[0];

    if (intersects) inside = !inside;
  }

  return inside;
}

function objectCenter(obj) {
  if (obj.type === "circle") {
    return [obj.x, obj.y];
  }

  if (obj.type === "image") {
    return [obj.x, obj.y];
  }

  const points = obj.points || [];

  if (!points.length) return [0, 0];

  const x = points.reduce(
    (sum, p) => sum + p[0], 0
  );

  const y = points.reduce(
    (sum, p) => sum + p[1], 0
  );

  return [
    x / points.length,
    y / points.length,
  ];
}

function moveObject(obj, dx, dy) {
  if (obj.type === "circle" || obj.type === "image") {
    return {
      ...obj,
      x: obj.x + dx,
      y: obj.y + dy,
    };
  }

  if (!obj.points) return obj;

  return {
    ...obj,
    points: obj.points.map(p => [
      p[0] + dx,
      p[1] + dy,
      p[2] ?? 0.5,
    ]),
  };
}

function splitStrokeAt(
  points,
  eraserPoint,
  radius
) {
  const segments = [];
  let current = [];
  let erased = false;

  // Densify long stroke segments before splitting
  const sampled = [];

  for (let i = 0; i < points.length; i++) {
    if (i === 0) {
      sampled.push(points[i]);
      continue;
    }

    const a = points[i - 1];
    const b = points[i];

    const distance = Math.hypot(
      b[0] - a[0],
      b[1] - a[1]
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

  for (const point of sampled) {
    const hit =
      Math.hypot(
        point[0] - eraserPoint[0],
        point[1] - eraserPoint[1]
      ) <= radius;

    if (hit) {
      erased = true;

      if (current.length) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push(point);
    }
  }

  if (current.length) segments.push(current);

  return {
    changed: erased,
    segments,
  };
}

function eraseAt(objects, point, radius = 12) {
  let changed = false;
  const next = [];

  for (const obj of objects) {
    // Images are not erased by drawing eraser
    if (obj.type === "image") {
      next.push(obj);
      continue;
    }

    if (obj.type === "circle") {
      const distance = Math.hypot(
        point[0] - obj.x,
        point[1] - obj.y
      );

      if (
        Math.abs(distance - obj.radius) <
        radius + obj.size / 2
      ) {
        changed = true;
      } else {
        next.push(obj);
      }

      continue;
    }

    const points = obj.points || [];

    if (!points.length) {
      next.push(obj);
      continue;
    }

    if (
      obj.type === "pen" ||
      obj.type === "highlighter"
    ) {
      // Quick hit check
      let intersects = false;

      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[i + 1] || a;

        if (
          distanceToSegment(point, a, b) <
          radius + obj.size / 2
        ) {
          intersects = true;
          break;
        }
      }

      if (!intersects) {
        next.push(obj);
        continue;
      }

      const result = splitStrokeAt(
        points,
        point,
        radius + obj.size / 2
      );

      if (!result.changed) {
        next.push(obj);
        continue;
      }

      changed = true;

      for (const segment of result.segments) {
        if (!segment.length) continue;

        next.push({
          ...obj,
          id: crypto.randomUUID(),
          points: segment,
        });
      }

      continue;
    }

    if (obj.type === "line") {
      const a = points[0];
      const b = points.at(-1);

      if (
        a && b &&
        distanceToSegment(point, a, b) <=
          radius + obj.size / 2
      ) {
        changed = true;
      } else {
        next.push(obj);
      }

      continue;
    }

    next.push(obj);
  }

  return changed ? next : objects;
}

function RenderObject({ obj }) {
  if (obj.type === "circle") {
    return (
      <Circle
        x={obj.x}
        y={obj.y}
        radius={obj.radius}
        stroke={obj.color}
        strokeWidth={obj.size}
        listening={false}
      />
    );
  }

  if (obj.type === "line") {
    return (
      <Line
        points={obj.points.flatMap(p => p.slice(0, 2))}
        stroke={obj.color}
        strokeWidth={obj.size}
        lineCap="round"
        lineJoin="round"
        listening={false}
      />
    );
  }

  if (!obj.points?.length) return null;

  return (
    <Path
      data={getStrokePath(obj.points, obj.size)}
      fill={obj.color}
      opacity={
        obj.type === "highlighter" ? 0.3 : 1
      }
      listening={false}
      perfectDrawEnabled={false}
    />
  );
}

export default function DrawingCanvas({ exportRef }) {
  const wrapperRef = useRef(null);
  const stageRef = useRef(null);
  const sessionRef = useRef(null);
  const latestRef = useRef(null);
  const previewRef = useRef(null);
  const frameRef = useRef(null);

  const editor = useEditor();
  latestRef.current = editor;

  const [availableWidth, setAvailableWidth] =
    useState(W);

  const [draft, setDraft] = useState(null);
  const [selection, setSelection] = useState([]);
  const [preview, setPreview] = useState(null);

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
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  const baseScale = Math.min(
    1,
    availableWidth / W
  );

  const scale = baseScale * editor.zoom;

  const {
    objects,
    tool,
    selectedImageId,
    setSelectedImageId,
    updateObject,
  } = editor;

  function getPoint(e) {
    const pos =
      stageRef.current?.getPointerPosition();

    if (!pos) return null;

    const pressure =
      e.evt.pointerType === "pen"
        ? Math.max(0.01, e.evt.pressure || 0.5)
        : 0.5;

    return [
      pos.x / scale,
      pos.y / scale,
      pressure,
    ];
  }

  function queueDraft(session) {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;

      const active = sessionRef.current;
      if (!active || active !== session) return;

      setDraft({
        id: "draft",
        type: session.mode,
        points: [...session.points],
        color: session.color,
        size: session.size,
      });
    });
  }

  function down(e) {
    if (sessionRef.current) return;

    const state = latestRef.current;
    const mode = state.tool;

    if (mode === "image") {
      if (
        e.target === e.target.getStage() ||
        e.target.getClassName() === "Rect"
      ) {
        state.setSelectedImageId(null);
      }
      return;
    }

    if (![
      "pen",
      "highlighter",
      "eraser",
      "lasso",
      "move",
    ].includes(mode)) return;

    if (e.evt.button !== undefined && e.evt.button !== 0) {
      return;
    }

    const point = getPoint(e);
    if (!point) return;

    if (
      point[0] < 0 || point[0] > W ||
      point[1] < 0 || point[1] > H
    ) return;

    if (mode === "move" && !selection.length) {
      return;
    }

    const session = {
      pointerId: e.evt.pointerId,
      mode,
      points: [point],
      start: point,
      original: state.objects,
      selected: [...selection],
      color: state.color,
      size: mode === "highlighter"
        ? Math.max(14, state.size * 4)
        : state.size,
    };

    sessionRef.current = session;

    try {
      e.evt.target?.setPointerCapture?.(
        e.evt.pointerId
      );
    } catch {
      // Pointer capture may be handled by canvas
    }

    if (mode === "eraser") {
      const next = eraseAt(
        session.original,
        point,
        12 / scale
      );

      previewRef.current = next;
      setPreview(next);
    } else if (
      mode === "pen" ||
      mode === "highlighter" ||
      mode === "lasso"
    ) {
      queueDraft(session);
    }
  }

  function move(e) {
    const session = sessionRef.current;

    if (
      !session ||
      session.pointerId !== e.evt.pointerId
    ) return;

    const point = getPoint(e);
    if (!point) return;

    if (
      session.mode === "pen" ||
      session.mode === "highlighter" ||
      session.mode === "lasso"
    ) {
      session.points.push(point);
      queueDraft(session);
      return;
    }

    if (session.mode === "eraser") {
      const current =
        previewRef.current || session.original;

      const next = eraseAt(
        current,
        point,
        12 / scale
      );

      previewRef.current = next;
      setPreview(next);
      return;
    }

    if (session.mode === "move") {
      const dx = point[0] - session.start[0];
      const dy = point[1] - session.start[1];

      const moved = session.original.map(obj =>
        session.selected.includes(obj.id)
          ? moveObject(obj, dx, dy)
          : obj
      );

      previewRef.current = moved;
      setPreview(moved);
    }
  }

  function finish(e, cancelled = false) {
    const session = sessionRef.current;

    if (
      !session ||
      session.pointerId !== e.evt.pointerId
    ) return;

    const state = latestRef.current;

    if (!cancelled) {
      const point = getPoint(e);

      if (
        point &&
        (session.mode === "pen" ||
          session.mode === "highlighter" ||
          session.mode === "lasso")
      ) {
        session.points.push(point);
      }

      if (
        session.mode === "pen" ||
        session.mode === "highlighter"
      ) {
        const shape =
          session.mode === "pen" &&
          state.autoShape
            ? recognizeShape(session.points)
            : null;

        state.add({
          id: crypto.randomUUID(),
          ...(shape || {
            type: session.mode,
            points: session.points,
          }),
          color: session.color,
          size: session.size,
        });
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

        setSelection(ids);

        // Automatically switch to Move
        if (ids.length) state.setTool("move");
      }

      if (
        session.mode === "eraser" ||
        session.mode === "move"
      ) {
        const result = previewRef.current;

        if (
          result &&
          JSON.stringify(result) !==
            JSON.stringify(session.original)
        ) {
          state.replace(result);
        }
      }
    }

    sessionRef.current = null;
    previewRef.current = null;

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    setPreview(null);
    setDraft(null);
  }

  useEffect(() => {
    if (
      editor.tool !== "move" &&
      editor.tool !== "lasso"
    ) {
      setSelection([]);
    }
  }, [editor.tool]);

  const displayedObjects = preview || objects;

  return (
    <div
      ref={wrapperRef}
      className="w-full"
    >
      <div className="mx-auto w-fit overflow-hidden bg-white shadow-2xl">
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
          onPointerUp={e => finish(e)}
          onPointerCancel={e => finish(e, true)}
          style={{ touchAction: "none" }}
        >
          <Layer>
            <Rect
              width={W}
              height={H}
              fill="#ffffff"
              listening
            />

            {displayedObjects.map(obj => {
              if (obj.type === "image") {
                return (
                  <EditableImage
                    key={obj.id}
                    object={obj}
                    selected={
                      tool === "image" &&
                      selectedImageId === obj.id
                    }
                    onSelect={setSelectedImageId}
                    onChange={updateObject}
                    readOnly={
                      tool !== "image" || obj.locked
                    }
                  />
                );
              }

              return (
                <RenderObject
                  key={obj.id}
                  obj={obj}
                />
              );
            })}

            {draft?.type === "lasso" && (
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
            )}

            {draft && draft.type !== "lasso" && (
              <RenderObject obj={draft}/>
            )}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
