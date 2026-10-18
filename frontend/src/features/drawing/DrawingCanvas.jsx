
import { useEffect, useRef, useState } from "react";
import { Stage, Layer, Rect, Path } from "react-konva";
import { useEditor } from "../../context/EditorContext";
import {
  PAGE_WIDTH,
  PAGE_HEIGHT,
  getStrokePath,
  findStrokeToErase
} from "./StrokeUtils.js";

export default function DrawingCanvas() {
  const wrapperRef = useRef(null);
  const stageRef = useRef(null);

  const drawingRef = useRef(false);
  const pointsRef = useRef([]);
  const pointerIdRef = useRef(null);
  const frameRef = useRef(null);

  const [width, setWidth] = useState(PAGE_WIDTH);
  const [draft, setDraft] = useState(null);

  const {
    strokes,
    activeTool,
    color,
    penSize,
    addStroke,
    removeStroke,
  } = useEditor();

  const stateRef = useRef(null);
  stateRef.current = {
    strokes,
    activeTool,
    color,
    penSize,
    addStroke,
    removeStroke,
  };

  // Responsive A4 page
  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const observer = new ResizeObserver(entries => {
      const newWidth = entries[0].contentRect.width;
      setWidth(Math.min(PAGE_WIDTH, newWidth));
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

  const scale = width / PAGE_WIDTH;

  function getPoint(e) {
    const stage = stageRef.current;
    const pos = stage?.getPointerPosition();

    if (!pos) return null;

    const nativeEvent = e.evt;

    const pressure =
      nativeEvent.pointerType === "pen"
        ? nativeEvent.pressure
        : 0.5;

    return [
      Math.max(0, Math.min(PAGE_WIDTH, pos.x / scale)),
      Math.max(0, Math.min(PAGE_HEIGHT, pos.y / scale)),
      Math.max(0.01, pressure || 0.5),
    ];
  }

  function refreshDraft() {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;

      const current = stateRef.current;

      setDraft({
        points: [...pointsRef.current],
        color: current.color,
        size: current.penSize,
      });
    });
  }

  function handleDown(e) {
    if (drawingRef.current) return;

    const point = getPoint(e);
    if (!point) return;

    const current = stateRef.current;

    if (current.activeTool === "eraser") {
      const id = findStrokeToErase(
        current.strokes,
        point[0],
        point[1]
      );

      if (id) current.removeStroke(id);

      drawingRef.current = true;
      pointerIdRef.current = e.evt.pointerId;
      return;
    }

    if (current.activeTool !== "pen") return;

    drawingRef.current = true;
    pointerIdRef.current = e.evt.pointerId;
    pointsRef.current = [point];

    const target = e.evt.target;
    if (target?.setPointerCapture) {
      target.setPointerCapture(e.evt.pointerId);
    }

    refreshDraft();
  }

  function handleMove(e) {
    if (!drawingRef.current) return;

    if (e.evt.pointerId !== pointerIdRef.current) {
      return;
    }

    const point = getPoint(e);
    if (!point) return;

    const current = stateRef.current;

    if (current.activeTool === "eraser") {
      const id = findStrokeToErase(
        current.strokes,
        point[0],
        point[1]
      );

      if (id) current.removeStroke(id);
      return;
    }

    pointsRef.current.push(point);
    refreshDraft();
  }

  function handleUp(e) {
    if (!drawingRef.current) return;

    if (
      e.evt.pointerId !== pointerIdRef.current
    ) {
      return;
    }

    const current = stateRef.current;

    if (
      current.activeTool === "pen" &&
      pointsRef.current.length
    ) {
      current.addStroke({
        id: crypto.randomUUID(),
        type: "pen",
        points: [...pointsRef.current],
        color: current.color,
        size: current.penSize,
      });
    }

    drawingRef.current = false;
    pointerIdRef.current = null;
    pointsRef.current = [];
    setDraft(null);
  }

  return (
    <div
      ref={wrapperRef}
      className="mx-auto w-full max-w-[794px]"
    >
      <div
        className="overflow-hidden bg-white shadow-2xl"
        style={{
          width,
          height: PAGE_HEIGHT * scale,
          touchAction: "none",
        }}
      >
        <Stage
          ref={stageRef}
          width={width}
          height={PAGE_HEIGHT * scale}
          scaleX={scale}
          scaleY={scale}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
        >
          <Layer listening={true}>
            <Rect
              width={PAGE_WIDTH}
              height={PAGE_HEIGHT}
              fill="#ffffff"
            />

            {strokes.map(stroke => (
              <Path
                key={stroke.id}
                data={getStrokePath(
                  stroke.points,
                  stroke.size
                )}
                fill={stroke.color}
                listening={false}
              />
            ))}

            {draft && (
              <Path
                data={getStrokePath(
                  draft.points,
                  draft.size
                )}
                fill={draft.color}
                listening={false}
              />
            )}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
