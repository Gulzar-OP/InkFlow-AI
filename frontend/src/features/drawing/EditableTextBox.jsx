
import { useEffect, useRef } from "react";
import {
  Group,
  Rect,
  Text,
  Transformer,
} from "react-konva";

export function textBoxHeight(object) {
  const fontSize = object.fontSize || 26;
  const width = Math.max(80, object.width || 350);
  const padding = object.padding ?? 12;

  const charsPerLine = Math.max(
    1,
    Math.floor(
      (width - padding * 2) / (fontSize * 0.55)
    )
  );

  const lines = (object.text || " ")
    .split("\n")
    .reduce(
      (total, line) =>
        total + Math.max(
          1,
          Math.ceil(line.length / charsPerLine)
        ),
      0
    );

  return Math.max(
    fontSize * 1.6,
    lines * fontSize * 1.3 + padding * 2
  );
}

export default function EditableTextBox({
  object,
  selected,
  editable,
  onSelect,
  onEdit,
  onChange,
}) {
  const groupRef = useRef(null);
  const transformerRef = useRef(null);

  const width = Math.max(80, object.width || 350);
  const height = textBoxHeight(object);
  const padding = object.padding ?? 12;

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;

    transformer.nodes(
      selected && editable && groupRef.current
        ? [groupRef.current]
        : []
    );

    transformer.forceUpdate();
    transformer.getLayer()?.batchDraw();
  }, [selected, editable, object]);

  return (
    <>
      <Group
        ref={groupRef}
        x={object.x}
        y={object.y}
        draggable={editable}
        listening={editable}
        onPointerDown={event => {
          event.cancelBubble = true;
          onSelect(object.id);
        }}
        onTap={event => {
          event.cancelBubble = true;
          onSelect(object.id);
        }}
        onDblClick={event => {
          event.cancelBubble = true;
          onEdit(object);
        }}
        onDblTap={event => {
          event.cancelBubble = true;
          onEdit(object);
        }}
        onDragEnd={event => {
          onChange({
            ...object,
            x: event.target.x(),
            y: event.target.y(),
          });
        }}
        onTransformEnd={() => {
          const node = groupRef.current;

          const sx = Math.max(
            0.1,
            Math.abs(node.scaleX())
          );

          const sy = Math.max(
            0.1,
            Math.abs(node.scaleY())
          );

          const updated = {
            ...object,
            x: node.x(),
            y: node.y(),
            width: Math.max(80, width * sx),
            fontSize: Math.max(
              10,
              Math.min(120, (object.fontSize || 26) * sy)
            ),
          };

          node.scaleX(1);
          node.scaleY(1);

          onChange(updated);
        }}
      >
        {(object.backgroundColor ||
          object.borderColor) && (
          <Rect
            width={width}
            height={height}
            fill={object.backgroundColor || undefined}
            stroke={object.borderColor || undefined}
            strokeWidth={object.borderColor ? 2 : 0}
            cornerRadius={object.cornerRadius ?? 10}
          />
        )}

        <Text
          x={padding}
          y={padding}
          width={Math.max(20, width - padding * 2)}
          text={object.text || ""}
          fontFamily={object.fontFamily || "Arial"}
          fontSize={object.fontSize || 26}
          fontStyle={object.bold ? "bold" : "normal"}
          fill={object.color || "#1e293b"}
          align={object.align || "left"}
          lineHeight={1.3}
          wrap="word"
        />
      </Group>

      {selected && editable && (
        <Transformer
          ref={transformerRef}
          rotateEnabled={false}
          flipEnabled={false}
          keepRatio={false}
          anchorSize={9}
          borderStroke="#6366f1"
          anchorStroke="#6366f1"
          anchorFill="#ffffff"
          enabledAnchors={[
            "middle-left",
            "middle-right",
            "top-left",
            "top-right",
            "bottom-left",
            "bottom-right",
          ]}
          boundBoxFunc={(oldBox, newBox) => {
            if (
              Math.abs(newBox.width) < 80 ||
              Math.abs(newBox.height) < 24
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
