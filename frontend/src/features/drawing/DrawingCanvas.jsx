
import { useRef, useState, useEffect } from "react";
import { Stage, Layer, Rect, Path, Line, Circle } from "react-konva";
import { useEditor } from "../../context/EditorContext";
import { getStrokePath } from "./StrokeUtils";
import { recognizeShape } from "./shapeUtils";

const W = 794;
const H = 1123;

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
      x < (b[0] - a[0]) * (y - a[1]) /
        (b[1] - a[1]) + a[0]
    ) {
      inside = !inside;
    }
  }

  return inside;
}

function objectCenter(obj) {
  if (obj.type === "circle") {
    return [obj.x, obj.y];
  }

  const points = obj.points || [];

  if (!points.length) return [0, 0];

  const x = points.reduce((s, p) => s + p[0], 0);
  const y = points.reduce((s, p) => s + p[1], 0);

  return [x / points.length, y / points.length];
}

function moveObject(obj, dx, dy) {
  if (obj.type === "circle") {
    return {
      ...obj,
      x: obj.x + dx,
      y: obj.y + dy
    };
  }

  return {
    ...obj,
    points: obj.points.map(p => [
      p[0] + dx, p[1] + dy, p[2] ?? 0.5
    ])
  };
}

function eraseAt(objects, point, radius = 12) {
  let changed = false;
  const next = [];

  for (const obj of objects) {
    if (obj.type === "circle") {
      const d = Math.hypot(
        point[0] - obj.x,
        point[1] - obj.y
      );

      if (Math.abs(d - obj.radius) < radius) {
        changed = true;
        continue;
      }

      next.push(obj);
      continue;
    }

    const pts = obj.points || [];
    if (!pts.length) {
      next.push(obj);
      continue;
    }

    // Split freehand strokes at erased points
    if (obj.type === "pen" || obj.type === "highlighter") {
      let segment = [];
      let removed = false;
      const segments = [];

      for (const p of pts) {
        const hit = Math.hypot(
          point[0] - p[0],
          point[1] - p[1]
        ) < radius + obj.size / 2;

        if (hit) {
          removed = true;
          if (segment.length) segments.push(segment);
          segment = [];
        } else {
          segment.push(p);
        }
      }

      if (segment.length) segments.push(segment);

      if (removed) {
        changed = true;

        segments.forEach((part, i) => {
          next.push({
            ...obj,
            id: crypto.randomUUID(),
            points: part
          });
        });
      } else {
        next.push(obj);
      }
    } else {
      const a = pts[0];
      const b = pts.at(-1);

      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const lengthSq = dx * dx + dy * dy;

      const t = lengthSq
        ? Math.max(0, Math.min(1,
            ((point[0] - a[0]) * dx +
             (point[1] - a[1]) * dy) / lengthSq
          ))
        : 0;

      const distance = Math.hypot(
        point[0] - (a[0] + t * dx),
        point[1] - (a[1] + t * dy)
      );

      if (distance < radius + obj.size / 2) {
        changed = true;
      } else {
        next.push(obj);
      }
    }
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
        listening={false}
      />
    );
  }

  return (
    <Path
      data={getStrokePath(obj.points, obj.size)}
      fill={obj.color}
      opacity={obj.type === "highlighter" ? 0.3 : 1}
      listening={false}
      perfectDrawEnabled={false}
    />
  );
}

export default function DrawingCanvas() {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const sessionRef = useRef(null);
  const stateRef = useRef(null);
  const frameRef = useRef(null);

  const [availableWidth, setAvailableWidth] = useState(W);
  const [draft, setDraft] = useState(null);
  const [selection, setSelection] = useState([]);
  const [renderObjects, setRenderObjects] = useState(null);

  const editor = useEditor();
  stateRef.current = editor;

  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      setAvailableWidth(entries[0].contentRect.width);
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null)
        cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const baseScale = Math.min(1, availableWidth / W);
  const scale = baseScale * editor.zoom;

  function pointFromEvent(e) {
    const stage = stageRef.current;
    const pos = stage?.getPointerPosition();
    if (!pos) return null;

    return [
      pos.x / scale,
      pos.y / scale,
      e.evt.pointerType === "pen"
        ? Math.max(0.05, e.evt.pressure || 0.5)
        : 0.5
    ];
  }

  function requestDraft(points, type, color, size) {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      setDraft({
        id: "draft",
        type,
        points: [...points],
        color,
        size
      });
    });
  }

  function down(e) {
    if (sessionRef.current) return;

    const p = pointFromEvent(e);
    if (!p) return;

    const state = stateRef.current;
    const mode = state.tool;

    const session = {
      id: e.evt.pointerId,
      mode,
      points: [p],
      color: state.color,
      size: mode === "highlighter"
        ? Math.max(14, state.size * 4)
        : state.size,
      original: state.objects,
      selected: [...selection],
      start: p
    };
    if (mode === "move") {
        if (selection.length === 0) {
            sessionRef.current = null;
            return;
        }
    }

    sessionRef.current = session;

    try {
      e.evt.target?.setPointerCapture?.(e.evt.pointerId);
    } catch {
      // Some browsers handle capture on the Konva stage
    }

    // if (mode === "eraser") {
    //   setRenderObjects(
    //     eraseAt(state.objects, p, 12 / scale)
    //   );
    if (mode === "eraser") {
        const next = eraseAt(
            state.objects, p, 12 / scale
        );

        renderRef.current = next;
        setRenderObjects(next);
        
    } else if (
      mode === "pen" ||
      mode === "highlighter" ||
      mode === "lasso"
    ) {
      requestDraft(
        session.points,
        mode,
        session.color,
        session.size
      );
    }
  }

  function move(e) {
    const s = sessionRef.current;
    if (!s || s.id !== e.evt.pointerId) return;

    const p = pointFromEvent(e);
    if (!p) return;

    s.points.push(p);

    if (s.mode === "eraser") {
      const current = renderRef.current || s.original;
      const next = eraseAt(current, p, 12 / scale);

      renderRef.current = next;
      setRenderObjects(next);
    } else if (
      s.mode === "pen" ||
      s.mode === "highlighter" ||
      s.mode === "lasso"
    ) {
      requestDraft(
        s.points, s.mode, s.color, s.size
      );
    } else if (s.mode === "move") {
      const dx = p[0] - s.start[0];
      const dy = p[1] - s.start[1];

      const changed = s.original.map(obj =>
        s.selected.includes(obj.id)
          ? moveObject(obj, dx, dy)
          : obj
      );

      renderRef.current = changed;
      setRenderObjects(changed);
    }
  }

  const renderRef = useRef(null);

  function up(e) {
    const s = sessionRef.current;
    if (!s || s.id !== e.evt.pointerId) return;

    const state = stateRef.current;
    const p = pointFromEvent(e);

    if (p && s.mode !== "move") s.points.push(p);

    if (s.mode === "pen" || s.mode === "highlighter") {
      const shape =
        s.mode === "pen" && state.autoShape
          ? recognizeShape(s.points)
          : null;

      if (shape?.type === "circle") {
        state.add({
          id: crypto.randomUUID(),
          ...shape,
          color: s.color,
          size: s.size
        });
      } else if (shape?.type === "line") {
        state.add({
          id: crypto.randomUUID(),
          type: "line",
          points: [
            [shape.x1, shape.y1],
            [shape.x2, shape.y2]
          ],
          color: s.color,
          size: s.size
        });
      } else {
        state.add({
          id: crypto.randomUUID(),
          type: s.mode,
          points: s.points,
          color: s.color,
          size: s.size
        });
      }
    }

    if (s.mode === "lasso" && s.points.length > 2) {
      const selected = state.objects
        .filter(obj =>
          pointInside(objectCenter(obj), s.points)
        )
        .map(obj => obj.id);

      setSelection(selected);
    }

    if (
      (s.mode === "eraser" || s.mode === "move") &&
      renderRef.current
    ) {
      state.replace(renderRef.current);
    }

    sessionRef.current = null;
    renderRef.current = null;
    setRenderObjects(null);
    setDraft(null);
  }

  // Reset active selection whenever tool changes
  useEffect(() => {
    if (editor.tool !== "move" && editor.tool !== "lasso") {
      setSelection([]);
    }
  }, [editor.tool]);

  const objectsToShow = renderObjects || editor.objects;

  return (
    <div ref={containerRef} className="w-full">
      <div className="mx-auto w-fit max-w-none shadow-xl">
        <Stage
          ref={stageRef}
          width={W * scale}
          height={H * scale}
          scaleX={scale}
          scaleY={scale}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          style={{ touchAction: "none" }}
        >
          <Layer>
            <Rect
              width={W}
              height={H}
              fill="white"
            />

            {objectsToShow.map(obj => (
              <RenderObject key={obj.id} obj={obj}/>
            ))}

            {draft?.type === "lasso" && (
              <Line
                points={draft.points.flatMap(p => p.slice(0, 2))}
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
