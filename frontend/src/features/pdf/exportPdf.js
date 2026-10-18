
import Konva from "konva";
import { jsPDF } from "jspdf";

import {
  PAGE_WIDTH as W,
  PAGE_HEIGHT as H,
  getStrokePath,
  getPenOpacity,
} from "../drawing/StrokeUtils";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Could not load notebook image"));

    image.src = src;
  });
}

function drawPaper(layer, template = "blank") {
  layer.add(new Konva.Rect({
    width: W,
    height: H,
    fill: "white",
  }));

  const gap = 28;

  if (["ruled", "grid"].includes(template)) {
    for (let y = gap; y < H; y += gap) {
      layer.add(new Konva.Line({
        points: [0, y, W, y],
        stroke: "#dce7f5",
        strokeWidth: 1,
      }));
    }
  }

  if (template === "grid") {
    for (let x = gap; x < W; x += gap) {
      layer.add(new Konva.Line({
        points: [x, 0, x, H],
        stroke: "#dce7f5",
        strokeWidth: 1,
      }));
    }
  }

  if (template === "dotted") {
    for (let y = gap; y < H; y += gap) {
      for (let x = gap; x < W; x += gap) {
        layer.add(new Konva.Circle({
          x, y,
          radius: 1.2,
          fill: "#b9c7d8",
        }));
      }
    }
  }
}

async function drawObject(layer, obj) {
  const style = {
    stroke: obj.color || "#1e293b",
    strokeWidth: obj.size || 3,
    fill: obj.fill || undefined,
  };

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

  if (obj.type === "circle") {
    layer.add(new Konva.Circle({
      x: obj.x,
      y: obj.y,
      radius: obj.radius,
      ...style,
    }));
    return;
  }

  if (["text", "sticker"].includes(obj.type)) {
    layer.add(new Konva.Text({
      x: obj.x,
      y: obj.y,
      text: obj.text || "",
      width: obj.width || 350,
      fontSize: obj.fontSize || 28,
      fontFamily: obj.fontFamily || "Arial",
      fontStyle: obj.bold ? "bold" : "normal",
      fill: obj.color || "#1e293b",
      lineHeight: 1.3,
    }));
    return;
  }

  if (obj.type === "ruler") {
    const dx = obj.x2 - obj.x1;
    const dy = obj.y2 - obj.y1;
    const length = Math.hypot(dx, dy);

    const color = obj.color || "#1e293b";

    layer.add(new Konva.Line({
      points: [
        obj.x1, obj.y1,
        obj.x2, obj.y2,
      ],
      stroke: color,
      strokeWidth: obj.size || 2,
    }));

    if (length > 0) {
      const nx = -dy / length;
      const ny = dx / length;

      for (let t = 0; t <= length; t += W / 210 * 5) {
        const x = obj.x1 + dx * t / length;
        const y = obj.y1 + dy * t / length;

        const major =
          Math.round(t / (W / 210 * 5)) % 2 === 0;

        layer.add(new Konva.Line({
          points: [
            x, y,
            x + nx * (major ? 12 : 6),
            y + ny * (major ? 12 : 6),
          ],
          stroke: color,
          strokeWidth: 1,
        }));
      }

      layer.add(new Konva.Text({
        x: (obj.x1 + obj.x2) / 2 + nx * 15,
        y: (obj.y1 + obj.y2) / 2 + ny * 15,
        text: `${(length * 210 / W).toFixed(1)} mm`,
        fontSize: 15,
        fill: color,
      }));
    }

    return;
  }

  const pts = obj.points || [];
  if (!pts.length) return;

  const a = pts[0];
  const b = pts.at(-1);

  if (obj.type === "line") {
    layer.add(new Konva.Line({
      points: [
        a[0], a[1],
        b[0], b[1],
      ],
      lineCap: "round",
      ...style,
    }));
    return;
  }

  if (obj.type === "arrow") {
    layer.add(new Konva.Arrow({
      points: [
        a[0], a[1],
        b[0], b[1],
      ],
      pointerLength: 14,
      pointerWidth: 12,
      ...style,
    }));
    return;
  }

  if (obj.type === "rectangle") {
    layer.add(new Konva.Rect({
      x: Math.min(a[0], b[0]),
      y: Math.min(a[1], b[1]),
      width: Math.abs(b[0] - a[0]),
      height: Math.abs(b[1] - a[1]),
      cornerRadius: obj.cornerRadius || 0,
      ...style,
    }));
    return;
  }

  if (obj.type === "ellipse") {
    layer.add(new Konva.Ellipse({
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
      radiusX: Math.abs(b[0] - a[0]) / 2,
      radiusY: Math.abs(b[1] - a[1]) / 2,
      ...style,
    }));
    return;
  }

  if (obj.type === "triangle") {
    layer.add(new Konva.Line({
      points: [
        (a[0] + b[0]) / 2, a[1],
        b[0], b[1],
        a[0], b[1],
      ],
      closed: true,
      ...style,
    }));
    return;
  }

  const penType =
    obj.penType ||
    (obj.type === "highlighter"
      ? "highlighter"
      : "ballpoint");

  layer.add(new Konva.Path({
    data: getStrokePath(
      pts,
      obj.size || 3,
      penType
    ),
    fill: obj.color || "#1e293b",
    opacity:
      obj.opacity ?? getPenOpacity(penType),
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

function safeFileName(name) {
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
    throw new Error("No notebook pages found");
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const total = notebook.pages.length;

  for (let i = 0; i < total; i++) {
    onProgress({
      current: i + 1,
      total,
    });

    const image = await renderPage(
      notebook.pages[i]
    );

    if (i > 0) {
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
    `${safeFileName(notebook.title)}.pdf`
  );

  return total;
}

export async function exportSinglePagePdf(page) {
  return exportNotebookPdf({
    title: page.title || "InkFlow_Page",
    pages: [page],
  });
}
