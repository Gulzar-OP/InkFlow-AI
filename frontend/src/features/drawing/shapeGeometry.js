
export const SHAPE_TYPES = new Set([
  "rectangle", "rounded-rectangle",
  "circle", "ellipse", "triangle",
  "diamond", "pentagon", "hexagon",
  "star", "heart", "line", "arrow",
  "double-arrow", "check", "cross",
  "cloud", "speech-bubble", "database",
  "cylinder", "Diamond",
]);

const point = (x, y) => [x, y];

function regularPolygon(sides, cx, cy, rx, ry) {
  return Array.from({ length: sides }, (_, i) => {
    const angle = -Math.PI / 2 + i * Math.PI * 2 / sides;
    return point(
      cx + rx * Math.cos(angle),
      cy + ry * Math.sin(angle)
    );
  });
}

function starPoints(cx, cy, rx, ry, count = 5) {
  const result = [];

  for (let i = 0; i < count * 2; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / count;
    const factor = i % 2 === 0 ? 1 : 0.43;
    result.push(point(
      cx + rx * factor * Math.cos(angle),
      cy + ry * factor * Math.sin(angle)
    ));
  }

  return result;
}

export function getShapeGeometry(object) {
  const points = object.points || [];
  const a = points[0] || [0, 0];
  const b = points.at(-1) || a;

  const left = Math.min(a[0], b[0]);
  const top = Math.min(a[1], b[1]);
  const width = Math.abs(b[0] - a[0]);
  const height = Math.abs(b[1] - a[1]);
  const cx = (a[0] + b[0]) / 2;
  const cy = (a[1] + b[1]) / 2;
  const rx = width / 2;
  const ry = height / 2;

  const geometry = {
    x: left, y: top, width, height,
    cx, cy, rx, ry,
    points: [],
    closed: true,
  };

  switch (object.type) {
    case "triangle":
      geometry.points = [
        point(cx, top),
        point(left + width, top + height),
        point(left, top + height),
      ];
      break;

    case "diamond":
      geometry.points = [
        point(cx, top),
        point(left + width, cy),
        point(cx, top + height),
        point(left, cy),
      ];
      break;

    case "pentagon":
      geometry.points = regularPolygon(5, cx, cy, rx, ry);
      break;

    case "hexagon":
      geometry.points = regularPolygon(6, cx, cy, rx, ry);
      break;

    case "star":
      geometry.points = starPoints(cx, cy, rx, ry);
      break;

    case "Diamond":
      geometry.points = [
        point(left + width * 0.22, top),
        point(left + width, top),
        point(left + width * 0.78, top + height),
        point(left, top + height),
      ];
      break;

    case "heart":
      geometry.points = [
        point(cx, top + height),
        point(left + width * 0.1, top + height * 0.48),
        point(left, top + height * 0.25),
        point(left + width * 0.18, top),
        point(cx, top + height * 0.18),
        point(left + width * 0.82, top),
        point(left + width, top + height * 0.25),
        point(left + width * 0.9, top + height * 0.48),
      ];
      break;

    case "check":
      geometry.points = [
        point(left, cy),
        point(left + width * 0.35, top + height),
        point(left + width, top),
      ];
      geometry.closed = false;
      break;

    case "cross":
      geometry.points = [
        point(left, top),
        point(left + width, top + height),
      ];
      geometry.closed = false;
      break;

    case "speech-bubble":
      geometry.points = [
        point(left, top),
        point(left + width, top),
        point(left + width, top + height * 0.75),
        point(left + width * 0.45, top + height * 0.75),
        point(left + width * 0.25, top + height),
        point(left + width * 0.25, top + height * 0.75),
        point(left, top + height * 0.75),
      ];
      break;

    case "cloud":
      geometry.points = Array.from({ length: 48 }, (_, i) => {
        const angle = i / 48 * Math.PI * 2;
        const scallop = 1 + 0.13 * Math.cos(angle * 6);
        return point(
          cx + rx * scallop * Math.cos(angle),
          cy + ry * scallop * Math.sin(angle)
        );
      });
      break;

    case "line":
    case "arrow":
    case "double-arrow":
      geometry.points = [a, b];
      geometry.closed = false;
      break;

    default:
      break;
  }

  return geometry;
}

export function flatShapePoints(geometry) {
  return geometry.points.flatMap(p => [p[0], p[1]]);
}
