
import { useEffect, useRef } from "react";
import {
  Group,
  Rect,
  Circle,
  Ellipse,
  Line,
  Arrow,
  Transformer,
} from "react-konva";

import {
  getShapeGeometry,
  flatShapePoints,
} from "./shapeGeometry";

import {
  getShapeCenter,
  getTransform,
  snapPosition,
} from "./shapeEditorUtils";

export function ShapeVisual({ object, listening = false }) {
  const obj = object;

  const style = {
    stroke: obj.color || "#1e293b",
    strokeWidth: obj.size || 3,
    fill: obj.fill || undefined,
    listening,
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

  const g = getShapeGeometry(obj);

  if (
    obj.type === "rectangle" ||
    obj.type === "rounded-rectangle"
  ) {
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

  if (
    obj.type === "arrow" ||
    obj.type === "double-arrow"
  ) {
    return (
      <Arrow
        points={flatShapePoints(g)}
        pointerLength={14}
        pointerWidth={12}
        pointerAtBeginning={
          obj.type === "double-arrow"
        }
        pointerAtEnding
        stroke={style.stroke}
        strokeWidth={style.strokeWidth}
        fill={style.stroke}
        lineCap="round"
        lineJoin="round"
        listening={listening}
      />
    );
  }

  if (obj.type === "cross") {
    return (
      <Group listening={listening}>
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

  if (
    obj.type === "database" ||
    obj.type === "cylinder"
  ) {
    return (
      <Group listening={listening}>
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
            listening={listening}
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

export default function EditableShape({
  object,
  selected,
  enabled,
  showTransformer,
  onSelect,
  onChange,
  onDragStart,
  onDragMove,
  onDragEnd,
  snapEnabled,
  gridSize,
}) {
  const groupRef = useRef(null);
  const transformerRef = useRef(null);

  const [cx, cy] = getShapeCenter(object);
  const transform = getTransform(object);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;

    transformer.nodes(
      showTransformer && groupRef.current
        ? [groupRef.current]
        : []
    );

    transformer.getLayer()?.batchDraw();
  }, [showTransformer, object]);

  function select(event) {
    if (!enabled) return;

    event.cancelBubble = true;

    onSelect(
      object.id,
      Boolean(
        event.evt.shiftKey ||
        event.evt.metaKey ||
        event.evt.ctrlKey
      )
    );
  }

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
        onPointerDown={select}
        onTap={select}
        onDragStart={event => {
          onDragStart?.(
            object.id,
            event.target.position()
          );
        }}
        onDragMove={event => {
          onDragMove?.(
            object.id,
            event.target.position()
          );
        }}
        onDragEnd={event => {
          const pos = snapPosition(
            event.target.position(),
            snapEnabled,
            gridSize
          );

          event.target.position(pos);

          onDragEnd?.(object.id, pos);
        }}
        onTransformEnd={() => {
          saveTransform(groupRef.current);
        }}
      >
        <ShapeVisual object={object} listening={enabled}/>
      </Group>

      {showTransformer && (
        <Transformer
          ref={transformerRef}
          rotateEnabled
          resizeEnabled
          flipEnabled={false}
          keepRatio={false}
          rotationSnaps={[0, 45, 90, 135, 180, 270]}
          borderStroke="#6366f1"
          anchorStroke="#6366f1"
          anchorFill="#ffffff"
          anchorSize={9}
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
