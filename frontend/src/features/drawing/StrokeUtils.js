
import getStroke from "perfect-freehand";

export const PAGE_WIDTH = 794;
export const PAGE_HEIGHT = 1123;

export function getStrokePath(points, size = 4) {
  if (!points?.length) return "";

  const outline = getStroke(points, {
    size,
    thinning: 0.65,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: false,
    start: {
      cap: true,
      taper: 0,
    },
    end: {
      cap: true,
      taper: 0,
    },
    last: true,
  });

  if (!outline.length) return "";

  // Smooth SVG path through outline points
  const commands = [
    `M ${outline[0][0]} ${outline[0][1]}`,
  ];

  for (let i = 1; i < outline.length; i++) {
    const [x, y] = outline[i];
    commands.push(`L ${x} ${y}`);
  }

  commands.push("Z");
  return commands.join(" ");
}

export function distanceToSegment(point, a, b) {
  const px = point[0];
  const py = point[1];

  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;

  if (len2 === 0) {
    return Math.hypot(px - a[0], py - a[1]);
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      ((px - a[0]) * dx +
        (py - a[1]) * dy) / len2
    )
  );

  return Math.hypot(
    px - (a[0] + t * dx),
    py - (a[1] + t * dy)
  );
}

export function findStrokeToErase(
  objects,
  point,
  radius = 12
) {
  for (let i = objects.length - 1; i >= 0; i--) {
    const obj = objects[i];

    if (!["pen", "highlighter", "line"].includes(obj.type)) {
      continue;
    }

    const points = obj.points || [];

    for (let j = 0; j < points.length; j++) {
      const a = points[j];
      const b = points[j + 1] || a;

      const d = distanceToSegment(point, a, b);

      if (d <= radius + obj.size / 2) {
        return obj.id;
      }
    }
  }

  return null;
}
