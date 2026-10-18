
import Konva from "konva";
import { jsPDF } from "jspdf";

import {
  PAGE_WIDTH as W,
  PAGE_HEIGHT as H,
  getStrokePath,
  getPenOpacity,
} from "../drawing/StrokeUtils";

import {
  SHAPE_TYPES,
  getShapeGeometry,
  flatShapePoints,
} from "../drawing/shapeGeometry";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Failed to load notebook image"));

    image.src = src;
  });
}

function drawPaper(layer, template = "blank") {
  layer.add(new Konva.Rect({
    width: W,
    height: H,
    fill: "#ffffff",
    listening: false,
  }));

  const spacing = 28;

  if (["ruled", "grid"].includes(template)) {
    for (let y = spacing; y < H; y += spacing) {
      layer.add(new Konva.Line({
        points: [0, y, W, y],
        stroke: "#dce7f5",
        strokeWidth: 1,
      }));
    }
  }

  if (template === "grid") {
    for (let x = spacing; x < W; x += spacing) {
      layer.add(new Konva.Line({
        points: [x, 0, x, H],
        stroke: "#dce7f5",
        strokeWidth: 1,
      }));
    }
  }

  if (template === "dotted") {
    for (let y = spacing; y < H; y += spacing) {
      for (let x = spacing; x < W; x += spacing) {
        layer.add(new Konva.Circle({
          x, y,
          radius: 1.2,
          fill: "#b9c7d8",
        }));
      }
    }
  }
}

function getShapeCenter(obj) {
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

function drawShape(layer, obj) {
  const [cx, cy] = getShapeCenter(obj);

  const t = {
    dx: obj.transform?.dx || 0,
    dy: obj.transform?.dy || 0,
    scaleX: obj.transform?.scaleX ?? 1,
    scaleY: obj.transform?.scaleY ?? 1,
    rotation: obj.transform?.rotation || 0,
  };

  const group = new Konva.Group({
    x: cx + t.dx,
    y: cy + t.dy,
    offsetX: cx,
    offsetY: cy,
    scaleX: t.scaleX,
    scaleY: t.scaleY,
    rotation: t.rotation,
  });

  const style = {
    stroke: obj.color || "#1e293b",
    strokeWidth: obj.size || 3,
    fill: obj.fill || undefined,
    lineCap: "round",
    lineJoin: "round",
  };

  if (obj.type === "circle") {
    group.add(new Konva.Circle({
      x: obj.x,
      y: obj.y,
      radius: obj.radius,
      ...style,
    }));

    layer.add(group);
    return;
  }

  const g = getShapeGeometry(obj);

  if (
    obj.type === "rectangle" ||
    obj.type === "rounded-rectangle"
  ) {
    group.add(new Konva.Rect({
      x: g.x,
      y: g.y,
      width: g.width,
      height: g.height,
      cornerRadius:
        obj.type === "rounded-rectangle" ? 18 : 0,
      ...style,
    }));
  } else if (obj.type === "ellipse") {
    group.add(new Konva.Ellipse({
      x: g.cx,
      y: g.cy,
      radiusX: g.rx,
      radiusY: g.ry,
      ...style,
    }));
  } else if (
    obj.type === "arrow" ||
    obj.type === "double-arrow"
  ) {
    group.add(new Konva.Arrow({
      points: flatShapePoints(g),
      pointerLength: 14,
      pointerWidth: 12,
      pointerAtBeginning:
        obj.type === "double-arrow",
      pointerAtEnding: true,
      ...style,
      fill: obj.color || "#1e293b",
    }));
  } else if (obj.type === "cross") {
    group.add(new Konva.Line({
      points: [
        g.x, g.y,
        g.x + g.width, g.y + g.height,
      ],
      ...style,
    }));

    group.add(new Konva.Line({
      points: [
        g.x + g.width, g.y,
        g.x, g.y + g.height,
      ],
      ...style,
    }));
  } else if (
    obj.type === "database" ||
    obj.type === "cylinder"
  ) {
    group.add(new Konva.Rect({
      x: g.x,
      y: g.y + g.height * 0.13,
      width: g.width,
      height: g.height * 0.74,
      ...style,
    }));

    [0.13, 0.87].forEach(value => {
      group.add(new Konva.Ellipse({
        x: g.cx,
        y: g.y + g.height * value,
        radiusX: g.rx,
        radiusY: g.height * 0.13,
        ...style,
      }));
    });

    if (obj.type === "database") {
      group.add(new Konva.Ellipse({
        x: g.cx,
        y: g.cy,
        radiusX: g.rx,
        radiusY: g.height * 0.13,
        stroke: style.stroke,
        strokeWidth: style.strokeWidth,
      }));
    }
  } else {
    group.add(new Konva.Line({
      points: flatShapePoints(g),
      closed: g.closed,
      ...style,
      fill: g.closed ? obj.fill : undefined,
    }));
  }

  layer.add(group);
}

async function drawObject(layer, obj) {
  if (obj.type === "image") {
    const image = await loadImage(obj.src);

    layer.add(new Konva.Image({
      image,
      x: obj.x,
      y: obj.y,
      width: obj.width,
      height: obj.height,
      offsetX: obj.width / 2,
      offsetY: obj.height / 2,
      rotation: obj.rotation || 0,
      scaleX: obj.flipX ? -1 : 1,
      scaleY: obj.flipY ? -1 : 1,
      opacity: obj.opacity ?? 1,
    }));

    return;
  }

  if (SHAPE_TYPES.has(obj.type)) {
    drawShape(layer, obj);
    return;
  }

  if (obj.type === "text") {
    const width = obj.width || 350;
    const padding = obj.padding ?? 12;

    const text = new Konva.Text({
      x: obj.x + padding,
      y: obj.y + padding,
      text: obj.text || "",
      width: Math.max(20, width - padding * 2),
      fontSize: obj.fontSize || 26,
      fontFamily: obj.fontFamily || "Arial",
      fontStyle: obj.bold ? "bold" : "normal",
      align: obj.align || "left",
      lineHeight: 1.3,
      fill: obj.color || "#1e293b",
    });

    if (obj.backgroundColor || obj.borderColor) {
      layer.add(new Konva.Rect({
        x: obj.x,
        y: obj.y,
        width,
        height: text.height() + padding * 2,
        fill: obj.backgroundColor || undefined,
        stroke: obj.borderColor || undefined,
        strokeWidth: obj.borderColor ? 2 : 0,
        cornerRadius: obj.cornerRadius ?? 10,
      }));
    }

    layer.add(text);
    return;
  }

  if (obj.type === "sticker") {
    layer.add(new Konva.Text({
      x: obj.x,
      y: obj.y,
      text: obj.text || "⭐",
      width: obj.width || 90,
      fontSize: obj.fontSize || 44,
    }));

    return;
  }

  if (obj.type === "ruler") {
    const length = Math.hypot(
      obj.x2 - obj.x1,
      obj.y2 - obj.y1
    );

    layer.add(new Konva.Line({
      points: [
        obj.x1, obj.y1,
        obj.x2, obj.y2,
      ],
      stroke: obj.color || "#1e293b",
      strokeWidth: obj.size || 2,
    }));

    layer.add(new Konva.Text({
      x: (obj.x1 + obj.x2) / 2,
      y: (obj.y1 + obj.y2) / 2 - 22,
      text: `${(length * 210 / W).toFixed(1)} mm`,
      fontSize: 15,
      fill: obj.color || "#1e293b",
    }));

    return;
  }

  if (!obj.points?.length) return;

  const penType = obj.penType ||
    (obj.type === "highlighter"
      ? "highlighter"
      : "ballpoint");

  layer.add(new Konva.Path({
    data: getStrokePath(
      obj.points,
      obj.size || 3,
      penType
    ),
    fill: obj.color || "#1e293b",
    opacity: obj.opacity ?? getPenOpacity(penType),
  }));
}

async function renderPage(page) {
  const container = document.createElement("div");

  Object.assign(container.style, {
    position: "fixed",
    left: "-10000px",
    top: "-10000px",
    pointerEvents: "none",
  });

  document.body.appendChild(container);

  const stage = new Konva.Stage({
    container,
    width: W,
    height: H,
  });

  try {
    const layer = new Konva.Layer();
    stage.add(layer);

    drawPaper(layer, page.template);

    for (const obj of page.objects || []) {
      await drawObject(layer, obj);
    }

    layer.draw();

    return stage.toDataURL({
      mimeType: "image/png",
      pixelRatio: 2,
    });
  } finally {
    stage.destroy();
    container.remove();
  }
}

function safeName(name) {
  return (name || "InkFlow_Notebook")
    .replace(/[\\/:*?"<>|]/g, "_")
    .trim()
    .slice(0, 80);
}

export async function exportNotebookPdf(
  notebook,
  onProgress = () => {}
) {
  if (!notebook?.pages?.length) {
    throw new Error("Notebook has no pages");
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const total = notebook.pages.length;

  for (let index = 0; index < total; index++) {
    onProgress({
      current: index + 1,
      total,
    });

    const image = await renderPage(
      notebook.pages[index]
    );

    if (index > 0) {
      pdf.addPage("a4", "portrait");
    }

    pdf.addImage(
      image,
      "PNG",
      0,
      0,
      210,
      297
    );
  }

  pdf.save(
    `${safeName(notebook.title)}.pdf`
  );

  return total;
}

export async function exportSinglePagePdf(page) {
  return exportNotebookPdf({
    title: page.title || "InkFlow_Page",
    pages: [page],
  });
}
