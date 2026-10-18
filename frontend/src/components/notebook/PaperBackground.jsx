
import {
  Rect,
  Line,
  Circle,
  Group,
} from "react-konva";

import {
  PAGE_WIDTH,
  PAGE_HEIGHT,
} from "../../features/drawing/StrokeUtils";

export default function PaperBackground({
  template = "blank",
}) {
  const width = PAGE_WIDTH;
  const height = PAGE_HEIGHT;

  const spacing = 28;
  const elements = [];

  if (template === "ruled" || template === "grid") {
    for (let y = spacing; y < height; y += spacing) {
      elements.push(
        <Line
          key={`h-${y}`}
          points={[0, y, width, y]}
          stroke="#dce7f5"
          strokeWidth={1}
          listening={false}
        />
      );
    }
  }

  if (template === "grid") {
    for (let x = spacing; x < width; x += spacing) {
      elements.push(
        <Line
          key={`v-${x}`}
          points={[x, 0, x, height]}
          stroke="#dce7f5"
          strokeWidth={1}
          listening={false}
        />
      );
    }
  }

  if (template === "dotted") {
    for (let y = spacing; y < height; y += spacing) {
      for (let x = spacing; x < width; x += spacing) {
        elements.push(
          <Circle
            key={`d-${x}-${y}`}
            x={x}
            y={y}
            radius={1.2}
            fill="#b9c7d8"
            listening={false}
          />
        );
      }
    }
  }

  return (
    <Group listening={false}>
      <Rect
        width={width}
        height={height}
        fill="#ffffff"
        listening={false}
      />

      {elements}
    </Group>
  );
}
