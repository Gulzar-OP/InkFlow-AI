
import { Link } from "react-router-dom";
import {
  ArrowLeft, Pen, Highlighter, Eraser,
  Lasso, Move, Undo2, Redo2,
  ZoomIn, ZoomOut, Trash2
} from "lucide-react";

import { useEditor } from "../context/EditorContext";
import DrawingCanvas from "../features/drawing/DrawingCanvas";

const TOOL_ITEMS = [
  { id: "pen", name: "Pen", Icon: Pen },
  {
    id: "highlighter",
    name: "Highlighter",
    Icon: Highlighter
  },
  { id: "eraser", name: "Eraser", Icon: Eraser },
  { id: "lasso", name: "Lasso", Icon: Lasso },
  { id: "move", name: "Move selection", Icon: Move }
];

const COLORS = [
  "#1e293b", "#2563eb", "#dc2626",
  "#16a34a", "#9333ea", "#f59e0b"
];

export default function EditorPage() {
  const {
    tool, setTool, color, setColor,
    size, setSize, zoom, setZoom,
    autoShape, setAutoShape,
    objects, past, future,
    undo, redo, clear
  } = useEditor();

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="flex items-center justify-between border-b bg-white px-5 py-4">
        <div className="flex items-center gap-3">
          <Link to="/dashboard" title="Dashboard">
            <ArrowLeft size={20}/>
          </Link>
          <div>
            <h1 className="font-bold">InkFlow Editor</h1>
            <p className="text-xs text-slate-500">
              Page 1 • A4 Portrait
            </p>
          </div>
        </div>

        <span className="text-xs text-slate-500">
          Local auto-save
        </span>
      </header>

      <div className="sticky top-0 z-10 border-b bg-white p-3 shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2">
          {TOOL_ITEMS.map(({ id, name, Icon }) => (
            <button
              key={id}
              title={name}
              onClick={() => setTool(id)}
              className={`rounded-xl p-3 ${
                tool === id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 hover:bg-slate-200"
              }`}
            >
              <Icon size={19}/>
            </button>
          ))}

          <div className="mx-2 h-8 w-px bg-slate-200"/>

          {COLORS.map(c => (
            <button
              key={c}
              title={c}
              onClick={() => {
                setColor(c);
                setTool("pen");
              }}
              className={`h-7 w-7 rounded-full ${
                color === c
                  ? "ring-2 ring-indigo-500 ring-offset-2"
                  : ""
              }`}
              style={{ background: c }}
            />
          ))}

          <label className="flex items-center gap-2 px-2 text-sm">
            Size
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
            {size}
          </label>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={autoShape}
              onChange={e =>
                setAutoShape(e.target.checked)
              }
              className="accent-indigo-600"
            />
            Auto shape
          </label>

          <div className="mx-2 h-8 w-px bg-slate-200"/>

          <button
            title="Undo"
            disabled={!past.length}
            onClick={undo}
            className="rounded-lg p-2 disabled:opacity-30"
          >
            <Undo2 size={19}/>
          </button>

          <button
            title="Redo"
            disabled={!future.length}
            onClick={redo}
            className="rounded-lg p-2 disabled:opacity-30"
          >
            <Redo2 size={19}/>
          </button>

          <button
            title="Zoom out"
            onClick={() =>
              setZoom(z => Math.max(0.5, z - 0.25))
            }
            className="rounded-lg p-2"
          >
            <ZoomOut size={19}/>
          </button>

          <span className="min-w-12 text-center text-sm">
            {Math.round(zoom * 100)}%
          </span>

          <button
            title="Zoom in"
            onClick={() =>
              setZoom(z => Math.min(3, z + 0.25))
            }
            className="rounded-lg p-2"
          >
            <ZoomIn size={19}/>
          </button>

          <button
            title="Clear page"
            onClick={() => {
              if (
                objects.length &&
                window.confirm("Clear all objects?")
              ) clear();
            }}
            className="rounded-lg p-2 text-red-600"
          >
            <Trash2 size={19}/>
          </button>
        </div>
      </div>

      <main className="overflow-auto p-5 md:p-10">
        <DrawingCanvas/>
      </main>

      <footer className="p-4 text-center text-xs text-slate-500">
        {objects.length} objects • Saved locally
      </footer>
    </div>
  );
}
