
import { jsPDF } from "jspdf";
import {
  PAGE_WIDTH,
  PAGE_HEIGHT,
} from "../drawing/StrokeUtils";

export async function exportA4Pdf(stage) {
  if (!stage) {
    throw new Error("Drawing canvas not found");
  }

  const previous = {
    width: stage.width(),
    height: stage.height(),
    scaleX: stage.scaleX(),
    scaleY: stage.scaleY(),
    x: stage.x(),
    y: stage.y(),
  };

  const transformers = stage.find("Transformer");

  try {
    // Hide editing handles
    transformers.forEach(node => node.hide());

    stage.size({
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
    });

    stage.scale({
      x: 1,
      y: 1,
    });

    stage.position({ x: 0, y: 0 });

    stage.batchDraw();

    // Allow scene redraw
    await new Promise(resolve =>
      requestAnimationFrame(resolve)
    );

    const dataUrl = stage.toDataURL({
      pixelRatio: 2,
      mimeType: "image/png",
    });

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    pdf.addImage(
      dataUrl,
      "PNG",
      0,
      0,
      210,
      297
    );

    pdf.save("InkFlow_Notes.pdf");
  } finally {
    stage.size({
      width: previous.width,
      height: previous.height,
    });

    stage.scale({
      x: previous.scaleX,
      y: previous.scaleY,
    });

    stage.position({
      x: previous.x,
      y: previous.y,
    });

    transformers.forEach(node => node.show());

    stage.batchDraw();
  }
}
