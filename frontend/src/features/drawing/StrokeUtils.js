
import getStroke from "perfect-freehand";

export const PAGE_WIDTH = 794;
export const PAGE_HEIGHT = 1123;

const STYLES = {
  ballpoint: {
    thinning: 0.15,
    smoothing: 0.65,
    streamline: 0.6,
  },
  fountain: {
    thinning: 0.8,
    smoothing: 0.6,
    streamline: 0.45,
  },
  brush: {
    thinning: 0.9,
    smoothing: 0.7,
    streamline: 0.6,
  },
  pencil: {
    thinning: 0.25,
    smoothing: 0.35,
    streamline: 0.4,
  },
  marker: {
    thinning: 0.05,
    smoothing: 0.6,
    streamline: 0.6,
  },
  highlighter: {
    thinning: 0,
    smoothing: 0.6,
    streamline: 0.55,
  },
};

export function getPenOpacity(type) {
  return {
    pencil: 0.65,
    marker: 0.85,
    highlighter: 0.3,
  }[type] ?? 1;
}

export function getStrokePath(
  points,
  size = 4,
  penType = "ballpoint"
) {
  if (!points?.length) return "";

  const style =
    STYLES[penType] || STYLES.ballpoint;

  const outline = getStroke(points, {
    size,
    ...style,
    simulatePressure: false,
    last: true,
    start: {
      cap: true,
      taper: penType === "brush" ? size : 0,
    },
    end: {
      cap: true,
      taper: penType === "brush" ? size * 2 : 0,
    },
  });

  if (!outline.length) return "";

  const commands = [
    `M ${outline[0][0]} ${outline[0][1]}`,
  ];

  for (let i = 1; i < outline.length; i++) {
    commands.push(
      `L ${outline[i][0]} ${outline[i][1]}`
    );
  }

  commands.push("Z");
  return commands.join(" ");
}

export function distanceToSegment(point, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSq = dx * dx + dy * dy;

  if (!lengthSq) {
    return Math.hypot(
      point[0] - a[0],
      point[1] - a[1]
    );
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      ((point[0] - a[0]) * dx +
        (point[1] - a[1]) * dy) / lengthSq
    )
  );

  return Math.hypot(
    point[0] - a[0] - t * dx,
    point[1] - a[1] - t * dy
  );
}
