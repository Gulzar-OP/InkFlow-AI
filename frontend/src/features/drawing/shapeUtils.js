
export function recognizeShape(points) {
  if (!points || points.length < 5) return null;

  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const width = maxX - minX;
  const height = maxY - minY;

  const start = points[0];
  const end = points.at(-1);

  const distance = (a, b) =>
    Math.hypot(a[0] - b[0], a[1] - b[1]);

  const diagonal = Math.hypot(width, height);

  if (diagonal < 20) return null;

  let pathLength = 0;

  for (let i = 1; i < points.length; i++) {
    pathLength += distance(
      points[i - 1],
      points[i]
    );
  }

  const direct = distance(start, end);

  // Straight line detection
  if (
    direct / Math.max(pathLength, 1) > 0.94
  ) {
    return {
      type: "line",
      points: [
        [start[0], start[1]],
        [end[0], end[1]],
      ],
    };
  }

  // Closed circular stroke detection
  const closed = direct < diagonal * 0.2;
  const aspect = width / Math.max(height, 1);

  if (
    closed &&
    aspect > 0.7 &&
    aspect < 1.3 &&
    pathLength > diagonal * 2
  ) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const radius = (width + height) / 4;

    const errors = points.map(p =>
      Math.abs(
        distance(p, [cx, cy]) - radius
      )
    );

    const avgError =
      errors.reduce((sum, x) => sum + x, 0) /
      errors.length;

    if (avgError < radius * 0.22) {
      return {
        type: "circle",
        x: cx,
        y: cy,
        radius,
      };
    }
  }

  return null;
}
