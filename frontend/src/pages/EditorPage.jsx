
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Pen,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Cloud,
} from "lucide-react";

import DrawingCanvas from "../features/drawing/DrawingCanvas";
import { useEditor } from "../context/EditorContext";

const COLORS = [
  "#1e293b",
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#9333ea",
  "#f59e0b",
];

export default function EditorPage() {
  const {
    activeTool,
    setActiveTool,
    color,
    setColor,
    penSize,
    setPenSize,
    undo,
    redo,
    clear,
    strokes,
    past,
    future,
  } = useEditor();

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-white px-6 py-4">
        <div className="flex items-center gap-4">
          <Link to="/dashboard">
            <ArrowLeft size={20} />
          </Link>

          <div>
            <h1 className="font-bold">InkFlow Editor</h1>
            <p className="text-xs text-slate-500">
              A4 Portrait • Page 1
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Cloud size={17} />
          Saved locally
        </div>
      </header>

      <div className="sticky top-0 z-10 border-b bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => setActiveTool("pen")}
            className={`rounded-xl p-3 ${
              activeTool === "pen"
                ? "bg-indigo-600 text-white"
                : "bg-slate-100"
            }`}
            title="Pen"
          >
            <Pen size={19} />
          </button>

          <button
            onClick={() => setActiveTool("eraser")}
            className={`rounded-xl p-3 ${
              activeTool === "eraser"
                ? "bg-indigo-600 text-white"
                : "bg-slate-100"
            }`}
            title="Stroke eraser"
          >
            <Eraser size={19} />
          </button>

          <div className="flex items-center gap-2">
            {COLORS.map(c => (
              <button
                key={c}
                onClick={() => {
                  setColor(c);
                  setActiveTool("pen");
                }}
                style={{ backgroundColor: c }}
                className={`h-7 w-7 rounded-full ${
                  color === c
                    ? "ring-2 ring-indigo-500 ring-offset-2"
                    : ""
                }`}
                title={c}
              />
            ))}
          </div>

          <label className="flex items-center gap-2 text-sm">
            Size
            <input
              type="range"
              min="1"
              max="20"
              value={penSize}
              onChange={e =>
                setPenSize(Number(e.target.value))
              }
            />
            <span>{penSize}</span>
          </label>

          <button
            onClick={undo}
            disabled={!past.length}
            className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30"
            title="Undo"
          >
            <Undo2 size={20} />
          </button>

          <button
            onClick={redo}
            disabled={!future.length}
            className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30"
            title="Redo"
          >
            <Redo2 size={20} />
          </button>

          <button
            onClick={() => {
              if (
                strokes.length &&
                window.confirm("Clear all handwriting?")
              ) {
                clear();
              }
            }}
            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
            title="Clear page"
          >
            <Trash2 size={20} />
          </button>
        </div>
      </div>

      <main className="px-4 py-8 md:py-12">
        <DrawingCanvas />
      </main>

      <footer className="py-5 text-center text-xs text-slate-500">
        {strokes.length} strokes • Local browser storage
      </footer>
    </div>
  );
}
