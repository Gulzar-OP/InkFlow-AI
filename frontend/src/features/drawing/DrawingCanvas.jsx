
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Stage,
  Layer,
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
import PaperBackground from "../../components/notebook/PaperBackground";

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

function centerOf(obj) {
  if (obj.type === "circle" || obj.type === "image") {
    return [obj.x, obj.y];
  }

  const points = obj.points || [];
  if (!points.length) return [0, 0];

  const x = points.reduce(
    (sum, p) => sum + p[0], 0
  ) / points.length;

  const y = points.reduce(
    (sum, p) => sum + p[1], 0
  ) / points.length;

  return [x, y];
}

function translateObject(obj, dx, dy) {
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

function splitStroke(points, center, radius) {
  let changed = false;
  let current = [];
  const segments = [];

  const sampled = [];

  for (let i = 0; i < points.length; i++) {
    if (i === 0) {
      sampled.push(points[i]);
      continue;
    }

    const a = points[i - 1];
    const b = points[i];

    const length = Math.hypot(
      b[0] - a[0],
      b[1] - a[1]
    );

    const steps = Math.max(1, Math.ceil(length / 3));

    for (let step = 1; step <= steps; step++) {
      const t = step / steps;

      sampled.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        (a[2] ?? 0.5) +
          ((b[2] ?? 0.5) - (a[2] ?? 0.5)) * t,
      ]);
    }
  }

  for (const point of sampled) {
    const hit = Math.hypot(
      point[0] - center[0],
      point[1] - center[1]
    ) <= radius;

    if (hit) {
      changed = true;

      if (current.length) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push(point);
    }
  }

  if (current.length) segments.push(current);

  return { changed, segments };
}

function eraseAt(objects, point, radius) {
  let changed = false;
  const result = [];

  for (const obj of objects) {
    if (obj.type === "image") {
      result.push(obj);
      continue;
    }

    if (obj.type === "circle") {
      const d = Math.hypot(
        point[0] - obj.x,
        point[1] - obj.y
      );

      const hit = Math.abs(d - obj.radius) <=
        radius + obj.size / 2;

      if (hit) changed = true;
      else result.push(obj);

      continue;
    }

    const points = obj.points || [];

    if (!points.length) {
      result.push(obj);
      continue;
    }

    const hit = points.some((p, index) =>
      distanceToSegment(
        point,
        p,
        points[index + 1] || p
      ) <= radius + (obj.size || 4) / 2
    );

    if (!hit) {
      result.push(obj);
      continue;
    }

    if (obj.type === "line") {
      changed = true;
      continue;
    }

    if (
      obj.type === "pen" ||
      obj.type === "highlighter"
    ) {
      const split = splitStroke(
        points,
        point,
        radius + obj.size / 2
      );

      if (split.changed) {
        changed = true;

        for (const segment of split.segments) {
          if (!segment.length) continue;

          result.push({
            ...obj,
            id: crypto.randomUUID(),
            points: segment,
          });
        }
      } else {
        result.push(obj);
      }

      continue;
    }

    result.push(obj);
  }

  return changed ? result : objects;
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

export default function DrawingCanvas({
  exportRef,
  template = "blank",
}) {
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
    if (!wrapperRef.current) return;

    const observer = new ResizeObserver(entries => {
      setAvailableWidth(
        Math.max(1, entries[0].contentRect.width)
      );
    });

    observer.observe(wrapperRef.current);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  const scale =
    Math.min(1, availableWidth / W) * editor.zoom;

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

  function queueDraft(session) {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;

      if (sessionRef.current !== session) return;

      setDraft({
        id: "draft",
        type: session.mode,
        points: [...session.points],
        color: session.color,
        size: session.size,
      });
    });
  }

  function handleDown(e) {
    if (sessionRef.current) return;

    const state = latestRef.current;
    const mode = state.tool;

    if (mode === "image") {
      if (e.target.getClassName() === "Stage") {
        state.setSelectedImageId(null);
      }
      return;
    }

    if (![
      "pen", "highlighter", "eraser", "lasso", "move"
    ].includes(mode)) return;

    if (
      e.evt.button !== undefined &&
      e.evt.button !== 0
    ) return;

    const point = getPoint(e);
    if (!point) return;

    if (
      point[0] < 0 || point[0] > W ||
      point[1] < 0 || point[1] > H
    ) return;

    if (mode === "move" && !selection.length) return;

    const session = {
      pointerId: e.evt.pointerId,
      mode,
      points: [point],
      start: point,
      selected: [...selection],
      original: state.objects,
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
      // Browser may handle pointer capture itself
    }

    if (mode === "eraser") {
      const result = eraseAt(
        state.objects,
        point,
        12 / scale
      );

      previewRef.current = result;
      setPreview(result);
    } else if ([
      "pen", "highlighter", "lasso"
    ].includes(mode)) {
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

    if ([
      "pen", "highlighter", "lasso"
    ].includes(session.mode)) {
      session.points.push(point);
      queueDraft(session);
      return;
    }

    if (session.mode === "eraser") {
      const current =
        previewRef.current || session.original;

      const result = eraseAt(
        current,
        point,
        12 / scale
      );

      previewRef.current = result;
      setPreview(result);
      return;
    }

    if (session.mode === "move") {
      const dx = point[0] - session.start[0];
      const dy = point[1] - session.start[1];

      const result = session.original.map(obj =>
        session.selected.includes(obj.id)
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

    if (!cancelled) {
      const point = getPoint(e);

      if (
        point &&
        ["pen", "highlighter", "lasso"].includes(
          session.mode
        )
      ) {
        session.points.push(point);
      }

      if ([
        "pen", "highlighter"
      ].includes(session.mode)) {
        const shape =
          session.mode === "pen" && state.autoShape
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
        session.points.length > 2
      ) {
        const ids = state.objects
          .filter(obj =>
            !obj.locked &&
            pointInside(
              centerOf(obj),
              session.points
            )
          )
          .map(obj => obj.id);

        setSelection(ids);

        if (ids.length) state.setTool("move");
      }

      if (
        ["eraser", "move"].includes(session.mode) &&
        previewRef.current &&
        previewRef.current !== session.original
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

  useEffect(() => {
    if (!["lasso", "move"].includes(editor.tool)) {
      setSelection([]);
    }
  }, [editor.tool]);

  const displayedObjects = preview || editor.objects;

  return (
    <div
      ref={wrapperRef}
      className="w-full"
    >
      <div className="mx-auto w-fit overflow-hidden bg-white shadow-xl">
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
