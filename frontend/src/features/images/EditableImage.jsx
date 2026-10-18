
import { useEffect, useRef } from "react";
import {
  Image as KonvaImage,
  Transformer,
} from "react-konva";
import useImage from "use-image";

export default function EditableImage({
  object,
  selected,
  onSelect,
  onChange,
  readOnly = false,
}) {
  const [image] = useImage(object.src);

  const imageRef = useRef(null);
  const transformerRef = useRef(null);

  useEffect(() => {
    if (!transformerRef.current) return;

    if (selected && !readOnly && imageRef.current) {
      transformerRef.current.nodes([imageRef.current]);
    } else {
      transformerRef.current.nodes([]);
    }

    transformerRef.current.getLayer()?.batchDraw();
  }, [selected, image, readOnly]);

  const flipX = object.flipX ? -1 : 1;
  const flipY = object.flipY ? -1 : 1;

  return (
    <>
      <KonvaImage
        ref={imageRef}
        image={image}

        x={object.x}
        y={object.y}

        width={object.width}
        height={object.height}

        offsetX={object.width / 2}
        offsetY={object.height / 2}

        scaleX={flipX}
        scaleY={flipY}

        rotation={object.rotation || 0}
        opacity={object.opacity ?? 1}

        draggable={!readOnly}
        listening={!readOnly}

        onPointerDown={e => {
          if (readOnly) return;

          e.cancelBubble = true;
          onSelect(object.id);
        }}

        onTap={e => {
          if (readOnly) return;

          e.cancelBubble = true;
          onSelect(object.id);
        }}

        onDragEnd={e => {
          onChange({
            ...object,
            x: e.target.x(),
            y: e.target.y(),
          });
        }}

        onTransformEnd={() => {
          const node = imageRef.current;

          // Scale includes flip direction
          const sx = node.scaleX();
          const sy = node.scaleY();

          const width = Math.max(
            20,
            object.width * Math.abs(sx)
          );

          const height = Math.max(
            20,
            object.height * Math.abs(sy)
          );

          node.scaleX(sx < 0 ? -1 : 1);
          node.scaleY(sy < 0 ? -1 : 1);

          onChange({
            ...object,
            x: node.x(),
            y: node.y(),
            width,
            height,
            rotation: node.rotation(),
            flipX: sx < 0,
            flipY: sy < 0,
          });
        }}
      />

      <Transformer
        ref={transformerRef}
        visible={selected && !readOnly}
        rotateEnabled
        keepRatio
        flipEnabled={false}
        anchorSize={10}
        borderStroke="#6366f1"
        anchorStroke="#6366f1"
        anchorFill="#ffffff"
        enabledAnchors={[
          "top-left",
          "top-right",
          "bottom-left",
          "bottom-right",
        ]}
        boundBoxFunc={(oldBox, newBox) => {
          if (
            Math.abs(newBox.width) < 20 ||
            Math.abs(newBox.height) < 20
          ) {
            return oldBox;
          }

          return newBox;
        }}
      />
    </>
  );
}
