
import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const W = 794;
const H = 1123;
const MAX_PDF_BYTES = 15 * 1024 * 1024;

export async function importPdfFirstPage(file) {
  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    throw new Error("Please select a PDF file");
  }

  if (file.size > MAX_PDF_BYTES) {
    throw new Error("PDF must be under 15 MB");
  }

  const bytes = new Uint8Array(
    await file.arrayBuffer()
  );

  const task = pdfjsLib.getDocument({
    data: bytes,
  });

  const pdf = await task.promise;

  try {
    const page = await pdf.getPage(1);

    const original = page.getViewport({
      scale: 1,
    });

    const factor = Math.min(
      W / original.width,
      H / original.height
    );

    const viewport = page.getViewport({
      scale: factor,
    });

    const canvas = document.createElement("canvas");

    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Canvas unavailable");
    }

    await page.render({
      canvasContext: context,
      viewport,
      canvas,
    }).promise;

    const width = viewport.width;
    const height = viewport.height;

    return {
      id: crypto.randomUUID(),
      type: "image",
      source: "pdf-background",
      src: canvas.toDataURL("image/png"),

      // Center coordinates
      x: W / 2,
      y: H / 2,

      width,
      height,

      rotation: 0,
      opacity: 1,
      flipX: false,
      flipY: false,
      locked: true,

      pageNumber: 1,
      totalPages: pdf.numPages,
      fileName: file.name,
    };
  } finally {
    await task.destroy();
  }
}
