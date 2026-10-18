
import { useRef, useState } from "react";
import {
  Link,
  Navigate,
  useParams,
} from "react-router-dom";

import {
  ArrowLeft,
  Pen,
  Highlighter,
  Eraser,
  Lasso,
  Move,
  Shapes,
  Image as ImageIcon,
  Type,
  Sticker,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Trash2,
  Download,
  PanelLeft,
  X,
  LoaderCircle,
} from "lucide-react";

import {
  EditorProvider,
  PEN_PRESETS,
  useEditor,
} from "../context/EditorContext";

import { useNotebooks } from "../context/NotebookContext";
import DrawingCanvas from "../features/drawing/DrawingCanvas";
import ImageToolbar from "../features/images/ImageToolbar";
import PdfToolbar from "../features/pdf/PdfToolbar";
import PageSidebar from "../components/notebook/PageSidebar";
import { exportNotebookPdf } from "../features/pdf/exportPdf";

const COLORS = [
  "#1e293b",
  "#ffffff",
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#9333ea",
  "#f59e0b",
  "#ec4899",
];

const TOOLS = [
  ["pen", "Pen", Pen],
  ["highlighter", "Highlighter", Highlighter],
  ["eraser", "Eraser", Eraser],
  ["lasso", "Lasso", Lasso],
  ["move", "Move", Move],
  ["shape", "Shapes", Shapes],
  ["text", "Text", Type],
  ["sticker", "Sticker", Sticker],
  ["image", "Image", ImageIcon],
];

const SHAPES = [
  ["rectangle", "Rectangle"],
  ["ellipse", "Ellipse"],
  ["line", "Line"],
  ["arrow", "Arrow"],
];

function EditorWorkspace({ notebook, page }) {
  const canvasRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(null);

  const { saveStatus } = useNotebooks();

  const {
    tool,
    setTool,
    penType,
    setPenType,
    color,
    setColor,
    size,
    setSize,
    zoom,
    setZoom,
    shapeType,
    setShapeType,
    fillColor,
    setFillColor,
    shapeFill,
    setShapeFill,
    autoShape,
    setAutoShape,
    objects,
    past,
    future,
    undo,
    redo,
    clear,
  } = useEditor();

  async function handleExport() {
    if (exporting) return;

    setExporting(true);
    setProgress(null);

    try {
      // Include the latest current-page objects,
      // even if IndexedDB autosave is still pending.
      const snapshot = {
        ...notebook,
        pages: notebook.pages.map(p =>
          p.id === page.id
            ? { ...p, objects }
            : p
        ),
      };

      await exportNotebookPdf(snapshot, setProgress);
    } catch (error) {
      console.error("Export failed:", error);
      alert(`PDF export failed: ${error.message}`);
    } finally {
      setExporting(false);
      setProgress(null);
    }
  }

  const toolButton = (id, label, Icon) => (
    <button
      key={id}
      title={label}
      onClick={() => setTool(id)}
      className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
        tool === id
          ? "bg-indigo-600 text-white shadow"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      <Icon size={19}/>
    </button>
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            title="Dashboard"
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <ArrowLeft size={20}/>
          </Link>

          <button
            title="Toggle pages sidebar"
            onClick={() => setSidebarOpen(v => !v)}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            {sidebarOpen
              ? <X size={19}/>
              : <PanelLeft size={19}/>}
          </button>

          <div>
            <h1 className="font-bold">{notebook.title}</h1>
            <p className="text-xs text-slate-500">
              {page.title} • A4 Portrait
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className={`text-xs ${
            saveStatus === "error"
              ? "text-red-600"
              : "text-slate-500"
          }`}>
            {saveStatus === "saved"
              ? "Saved locally"
              : saveStatus === "error"
                ? "Save failed"
                : "Saving..."}
          </span>

          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {exporting
              ? <LoaderCircle size={17} className="animate-spin"/>
              : <Download size={17}/>}

            {exporting
              ? `Page ${progress?.current || 1}/${progress?.total || notebook.pages.length}`
              : "Export Notebook PDF"}
          </button>
        </div>
      </header>

      {/* Main Drawing Toolbar */}
      <section className="sticky top-0 z-20 border-b bg-white/95 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2">
          {TOOLS.map(([id, label, Icon]) =>
            toolButton(id, label, Icon)
          )}

          <div className="mx-2 h-7 w-px bg-slate-200"/>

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
            title="Clear page"
            onClick={() => {
              if (objects.length &&
                  window.confirm("Clear this page?")) {
                clear();
              }
            }}
            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
          >
            <Trash2 size={19}/>
          </button>
        </div>

        {/* Pen Preset Toolbar */}
        <div className="mx-auto mt-3 flex max-w-7xl flex-wrap items-center justify-center gap-3 border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold text-slate-500">
            Pen Style
          </span>

          <select
            value={
              tool === "highlighter"
                ? "highlighter"
                : penType
            }
            onChange={e => {
              if (e.target.value === "highlighter") {
                setTool("highlighter");
              } else {
                setPenType(e.target.value);
              }
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {Object.entries(PEN_PRESETS).map(
              ([key, preset]) => (
                <option key={key} value={key}>
                  {preset.label}
                </option>
              )
            )}
          </select>

          {COLORS.map(c => (
            <button
              key={c}
              onClick={() => setColor(c)}
              title={c}
              style={{ background: c }}
              className={`h-7 w-7 rounded-full border border-slate-300 ${
                color === c
                  ? "ring-2 ring-indigo-500 ring-offset-2"
                  : ""
              }`}
            />
          ))}

          <label className="flex items-center gap-2 text-sm">
            Custom
            <input
              type="color"
              value={color}
              onChange={e => setColor(e.target.value)}
              className="h-8 w-9 cursor-pointer"
            />
          </label>

          <label className="flex items-center gap-2 text-sm">
            Thickness
            <input
              type="range"
              min="1"
              max="40"
              value={size}
              onChange={e =>
                setSize(Number(e.target.value))
              }
              className="w-24 accent-indigo-600"
            />
            <span className="w-6">{size}</span>
          </label>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={autoShape}
              onChange={e => setAutoShape(e.target.checked)}
            />
            Auto Shape
          </label>
        </div>

        {/* Shape Design Toolbar */}
        {tool === "shape" && (
          <div className="mx-auto mt-3 flex flex-wrap items-center justify-center gap-3 border-t pt-3">
            <span className="text-xs font-semibold text-slate-500">
              Shape
            </span>

            <select
              value={shapeType}
              onChange={e => setShapeType(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              {SHAPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={shapeFill}
                onChange={e => setShapeFill(e.target.checked)}
              />
              Fill Shape
            </label>

            {shapeFill && (
              <label className="flex items-center gap-2 text-xs">
                Fill Color
                <input
                  type="color"
                  value={fillColor}
                  onChange={e => setFillColor(e.target.value)}
                />
              </label>
            )}
          </div>
        )}

        <div className="mx-auto mt-3 flex flex-wrap items-center justify-center gap-3 border-t pt-3">
          <ImageToolbar/>
          <PdfToolbar/>

          <div className="mx-2 h-7 w-px bg-slate-200"/>

          <button
            title="Zoom out"
            onClick={() =>
              setZoom(z => Math.max(0.5, z - 0.25))
            }
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <ZoomOut size={19}/>
          </button>

          <span className="text-sm">
            {Math.round(zoom * 100)}%
          </span>

          <button
            title="Zoom in"
            onClick={() =>
              setZoom(z => Math.min(3, z + 0.25))
            }
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <ZoomIn size={19}/>
          </button>
        </div>
      </section>

      {/* Notebook Page Sidebar + Canvas */}
      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <div className="hidden md:block">
            <PageSidebar
              notebook={notebook}
              activePageId={page.id}
            />
          </div>
        )}

        <main className="min-w-0 flex-1 overflow-auto p-5 md:p-9">
          <DrawingCanvas
            exportRef={canvasRef}
            template={page.template}
          />
        </main>
      </div>

      <footer className="border-t bg-white px-5 py-3 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2">
          <span>
            {objects.length} objects • {notebook.pages.length} pages
          </span>
          <span>
            {penType} • {tool} • A4 Portrait
          </span>
          <span>
            Local-first • IndexedDB
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function EditorPage() {
  const { notebookId, pageId } = useParams();

  const {
    ready,
    getNotebook,
    updatePage,
  } = useNotebooks();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading notebook...
      </div>
    );
  }

  const notebook = getNotebook(notebookId);

  if (!notebook) {
    return <Navigate to="/dashboard" replace/>;
  }

  const page = notebook.pages.find(p => p.id === pageId);

  if (!page) {
    return (
      <Navigate
        to={`/editor/${notebook.id}/${notebook.pages[0].id}`}
        replace
      />
    );
  }

  return (
    <EditorProvider
      key={`${notebook.id}:${page.id}`}
      initialObjects={page.objects}
      onObjectsChange={objects =>
        updatePage(
          notebook.id,
          page.id,
          { objects }
        )
      }
    >
      <EditorWorkspace
        notebook={notebook}
        page={page}
      />
    </EditorProvider>
  );
}
