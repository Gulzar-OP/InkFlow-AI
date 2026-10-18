
import getStroke from "perfect-freehand";

export const PAGE_WIDTH = 794;
export const PAGE_HEIGHT = 1123;

export function getStrokePath(points, size = 4) {
  if (!points || points.length === 0) {
    return "";
  }

  const outline = getStroke(points, {
    size,
    thinning: 0.65,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: false,
    start: { cap: true },
    end: { cap: true },
    last: true,
  });

  if (!outline.length) return "";

  const first = outline[0];

  const commands = [
    `M ${first[0]} ${first[1]}`
  ];

  for (let i = 1; i < outline.length; i++) {
    const [x, y] = outline[i];
    commands.push(`L ${x} ${y}`);
  }

  commands.push("Z");

  return commands.join(" ");
}

// Distance between a point and a line segment
function distanceToSegment(px, py, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];

  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(px - a[0], py - a[1]);
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      ((px - a[0]) * dx +
        (py - a[1]) * dy) / lengthSquared
    )
  );

  return Math.hypot(
    px - (a[0] + t * dx),
    py - (a[1] + t * dy)
  );
}

// Find topmost stroke close to eraser
export function findStrokeToErase(strokes, x, y) {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const stroke = strokes[i];
    const points = stroke.points || [];

    const radius = 10 + (stroke.size || 4) / 2;

    for (let j = 0; j < points.length; j++) {
      const a = points[j];
      const b = points[j + 1] || a;

      if (distanceToSegment(x, y, a, b) <= radius) {
        return stroke.id;
      }
    }
  }

  return null;
}
