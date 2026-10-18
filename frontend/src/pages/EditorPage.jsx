
import { useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  ArrowLeft,
  Pen,
  Highlighter,
  Eraser,
  Lasso,
  Move,
  Image as ImageIcon,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Trash2,
  Download,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { useEditor } from "../context/EditorContext";

import DrawingCanvas from "../features/drawing/DrawingCanvas";
import ImageToolbar from "../features/images/ImageToolbar";
import PdfToolbar from "../features/pdf/PdfToolbar";
import { exportA4Pdf } from "../features/pdf/exportPdf";

const TOOLS = [
  { id: "pen", label: "Pen", Icon: Pen },
  {
    id: "highlighter",
    label: "Highlighter",
    Icon: Highlighter,
  },
  {
    id: "eraser",
    label: "Eraser",
    Icon: Eraser,
  },
  {
    id: "lasso",
    label: "Lasso",
    Icon: Lasso,
  },
  {
    id: "move",
    label: "Move",
    Icon: Move,
  },
  {
    id: "image",
    label: "Image Select",
    Icon: ImageIcon,
  },
];

const COLORS = [
  "#1e293b",
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#9333ea",
  "#f59e0b",
];

export default function EditorPage() {
  const stageRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  const {
    tool,
    setTool,

    color,
    setColor,

    size,
    setSize,

    zoom,
    setZoom,

    autoShape,
    setAutoShape,

    objects,
    past,
    future,

    saveStatus,

    undo,
    redo,
    clear,
  } = useEditor();

  async function handleExport() {
    if (exporting) return;

    setExporting(true);

    try {
      await exportA4Pdf(stageRef.current);
    } catch (error) {
      console.error(error);
      alert("PDF export failed: " + error.message);
    } finally {
      setExporting(false);
    }
  }

  function handleClear() {
    if (!objects.length) return;

    if (window.confirm("Clear entire page?")) {
      clear();
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="rounded-lg p-2 hover:bg-slate-100"
            title="Back to dashboard"
          >
            <ArrowLeft size={20} />
          </Link>

          <div>
            <h1 className="text-lg font-bold">
              InkFlow Editor
            </h1>

            <p className="text-xs text-slate-500">
              Untitled Notebook • A4 Portrait
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {saveStatus === "error" ? (
            <span className="flex items-center gap-1 text-xs text-red-600">
              <AlertCircle size={15}/>
              Save failed
            </span>
          ) : (
            <span className="flex items-center gap-1 text-xs text-green-700">
              <CheckCircle2 size={15}/>
              Saved locally
            </span>
          )}

          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download size={17}/>
            {exporting ? "Exporting..." : "Export PDF"}
          </button>
        </div>
      </header>

      {/* Drawing Toolbar */}
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2">
          {TOOLS.map(({ id, label, Icon }) => (
            <button
              key={id}
              title={label}
              onClick={() => setTool(id)}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition ${
                tool === id
                  ? "bg-indigo-600 text-white shadow-md"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Icon size={19}/>
            </button>
          ))}

          <div className="mx-1 hidden h-8 w-px bg-slate-200 md:block"/>

          {COLORS.map(c => (
            <button
              key={c}
              title={c}
              onClick={() => {
                setColor(c);
                setTool("pen");
              }}
              className={`h-7 w-7 shrink-0 rounded-full transition ${
                color === c
                  ? "ring-2 ring-indigo-500 ring-offset-2"
                  : ""
              }`}
              style={{ backgroundColor: c }}
            />
          ))}

          <label className="flex items-center gap-2 px-2 text-sm">
            <span>Size</span>

            <input
              type="range"
              min="1"
              max="25"
              value={size}
              onChange={e =>
                setSize(Number(e.target.value))
              }
              className="w-24 accent-indigo-600"
            />

            <span className="w-5 text-center">{size}</span>
          </label>

          <label className="flex items-center gap-2 px-2 text-sm">
            <input
              type="checkbox"
              checked={autoShape}
              onChange={e =>
                setAutoShape(e.target.checked)
              }
              className="accent-indigo-600"
            />
            Auto Shape
          </label>

          <div className="mx-1 hidden h-8 w-px bg-slate-200 md:block"/>

          <button
            title="Undo"
            onClick={undo}
            disabled={!past.length}
            className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30"
          >
            <Undo2 size={19}/>
          </button>

          <button
            title="Redo"
            onClick={redo}
            disabled={!future.length}
            className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30"
          >
            <Redo2 size={19}/>
          </button>

          <button
            title="Zoom out"
            onClick={() =>
              setZoom(z =>
                Math.max(0.5, Number((z - 0.25).toFixed(2)))
              )
            }
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <ZoomOut size={19}/>
          </button>

          <span className="min-w-12 text-center text-sm">
            {Math.round(zoom * 100)}%
          </span>

          <button
            title="Zoom in"
            onClick={() =>
              setZoom(z =>
                Math.min(3, Number((z + 0.25).toFixed(2)))
              )
            }
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <ZoomIn size={19}/>
          </button>

          <button
            title="Clear page"
            onClick={handleClear}
            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
          >
            <Trash2 size={19}/>
          </button>
        </div>
      </div>

      {/* Image + PDF Tools */}
      <div className="flex flex-wrap items-center justify-center gap-4 border-b border-slate-200 bg-white px-4 py-3">
        <ImageToolbar/>
        <PdfToolbar/>
      </div>

      {/* Canvas */}
      <main className="flex-1 overflow-auto p-4 md:p-10">
        <DrawingCanvas exportRef={stageRef}/>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white px-5 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {objects.length} objects • Page 1 of 1
          </span>

          <span>
            Tool: {tool} • Zoom: {Math.round(zoom * 100)}%
          </span>

          <span>
            XP-Pen Ready • Local Storage
          </span>
        </div>
      </footer>
    </div>
  );
}
