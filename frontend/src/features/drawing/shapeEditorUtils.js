
import { SHAPE_TYPES } from "./shapeGeometry";

export const GRID_SIZE = 10;
export const PAGE_WIDTH = 794;
export const PAGE_HEIGHT = 1123;

export function isEditableShape(obj) {
  return SHAPE_TYPES.has(obj.type);
}

export function getShapeCenter(obj) {
  if (obj.type === "circle") {
    return [obj.x, obj.y];
  }

  const points = obj.points || [];
  if (!points.length) return [0, 0];

  const a = points[0];
  const b = points.at(-1);

  return [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
}

export function getTransform(obj) {
  return {
    dx: obj.transform?.dx ?? 0,
    dy: obj.transform?.dy ?? 0,
    scaleX: obj.transform?.scaleX ?? 1,
    scaleY: obj.transform?.scaleY ?? 1,
    rotation: obj.transform?.rotation ?? 0,
  };
}

export function getShapePosition(obj) {
  const [cx, cy] = getShapeCenter(obj);
  const t = getTransform(obj);

  return {
    x: cx + t.dx,
    y: cy + t.dy,
  };
}

export function snap(value, size = GRID_SIZE) {
  return Math.round(value / size) * size;
}

export function snapPosition(
  position,
  enabled = true,
  size = GRID_SIZE
) {
  if (!enabled) return position;

  return {
    x: snap(position.x, size),
    y: snap(position.y, size),
  };
}

export function translateShape(obj, dx, dy) {
  const t = getTransform(obj);

  return {
    ...obj,
    transform: {
      ...t,
      dx: t.dx + dx,
      dy: t.dy + dy,
    },
  };
}

export function reorderObjects(objects, selectedIds, action) {
  const ids = new Set(selectedIds);

  if (!ids.size) return objects;

  const result = [...objects];

  switch (action) {
    case "front":
      return [
        ...result.filter(obj => !ids.has(obj.id)),
        ...result.filter(obj => ids.has(obj.id)),
      ];

    case "back":
      return [
        ...result.filter(obj => ids.has(obj.id)),
        ...result.filter(obj => !ids.has(obj.id)),
      ];

    case "forward":
      for (let i = result.length - 2; i >= 0; i--) {
        if (
          ids.has(result[i].id) &&
          !ids.has(result[i + 1].id)
        ) {
          [result[i], result[i + 1]] =
            [result[i + 1], result[i]];
        }
      }
      return result;

    case "backward":
      for (let i = 1; i < result.length; i++) {
        if (
          ids.has(result[i].id) &&
          !ids.has(result[i - 1].id)
        ) {
          [result[i], result[i - 1]] =
            [result[i - 1], result[i]];
        }
      }
      return result;

    default:
      return objects;
  }
}

export function findAlignmentGuides(
  selectedPosition,
  otherPositions,
  tolerance = 6
) {
  const result = {
    x: null,
    y: null,
    snappedX: selectedPosition.x,
    snappedY: selectedPosition.y,
  };

  const xTargets = [
    PAGE_WIDTH / 2,
    ...otherPositions.map(p => p.x),
  ];

  const yTargets = [
    PAGE_HEIGHT / 2,
    ...otherPositions.map(p => p.y),
  ];

  let dx = tolerance + 1;
  let dy = tolerance + 1;

  for (const target of xTargets) {
    const diff = Math.abs(selectedPosition.x - target);

    if (diff < dx && diff <= tolerance) {
      dx = diff;
      result.x = target;
      result.snappedX = target;
    }
  }

  for (const target of yTargets) {
    const diff = Math.abs(selectedPosition.y - target);

    if (diff < dy && diff <= tolerance) {
      dy = diff;
      result.y = target;
      result.snappedY = target;
    }
  }

  return result;
}
