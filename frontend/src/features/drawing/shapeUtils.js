
export function recognizeShape(points) {
  if (points.length < 5) return null;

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

  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += distance(points[i - 1], points[i]);
  }

  // Straight line: total movement close to endpoint distance
  const direct = distance(start, end);

  if (direct / Math.max(length, 1) > 0.94) {
    return {
      type: "line",
      x1: start[0], y1: start[1],
      x2: end[0], y2: end[1]
    };
  }

  // Closed paths: candidate circle
  const closed = direct < diagonal * 0.20;
  const aspect = width / Math.max(height, 1);

  if (
    closed &&
    aspect > 0.7 &&
    aspect < 1.3 &&
    length > diagonal * 2
  ) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const radius = (width + height) / 4;

    const errors = points.map(p =>
      Math.abs(distance(p, [cx, cy]) - radius)
    );

    const averageError =
      errors.reduce((a, b) => a + b, 0) /
      errors.length;

    if (averageError < radius * 0.22) {
      return {
        type: "circle",
        x: cx, y: cy, radius
      };
    }
  }

  return null;
}
