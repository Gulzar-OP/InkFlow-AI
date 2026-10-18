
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
  Image as ImageIcon,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Trash2,
  Download,
  PanelLeft,
  X,
} from "lucide-react";

import {
  EditorProvider,
  useEditor,
} from "../context/EditorContext";

import { useNotebooks } from "../context/NotebookContext";

import DrawingCanvas from "../features/drawing/DrawingCanvas";
import ImageToolbar from "../features/images/ImageToolbar";
import PdfToolbar from "../features/pdf/PdfToolbar";
import { exportA4Pdf } from "../features/pdf/exportPdf";
import PageSidebar from "../components/notebook/PageSidebar";

const TOOLS = [
  { id: "pen", Icon: Pen, label: "Pen" },
  { id: "highlighter", Icon: Highlighter, label: "Highlighter" },
  { id: "eraser", Icon: Eraser, label: "Eraser" },
  { id: "lasso", Icon: Lasso, label: "Lasso" },
  { id: "move", Icon: Move, label: "Move" },
  { id: "image", Icon: ImageIcon, label: "Select Image" },
];

const COLORS = [
  "#1e293b",
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#9333ea",
  "#f59e0b",
];

function EditorWorkspace({ notebook, page }) {
  const exportRef = useRef(null);

  const [exporting, setExporting] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const { saveStatus } = useNotebooks();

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
    undo,
    redo,
    clear,
  } = useEditor();

  async function handleExport() {
    if (exporting) return;

    setExporting(true);

    try {
      await exportA4Pdf(exportRef.current);
    } catch (error) {
      console.error(error);
      alert(error.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <Link to="/dashboard" title="Dashboard">
            <ArrowLeft size={20}/>
          </Link>

          <button
            title="Toggle pages"
            onClick={() => setSidebarOpen(v => !v)}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            {sidebarOpen ? (
              <X size={19}/>
            ) : (
              <PanelLeft size={19}/>
            )}
          </button>

          <div>
            <h1 className="font-bold">
              {notebook.title}
            </h1>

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
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            <Download size={17}/>
            {exporting ? "Exporting" : "Export PDF"}
          </button>
        </div>
      </header>

      <div className="sticky top-0 z-20 border-b bg-white p-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {TOOLS.map(({ id, label, Icon }) => (
            <button
              key={id}
              title={label}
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

          <div className="mx-1 h-8 w-px bg-slate-200"/>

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
              style={{ backgroundColor: c }}
            />
          ))}

          <label className="flex items-center gap-2 text-sm">
            Size
            <input
              type="range"
              min="1"
              max="25"
              value={size}
              onChange={e =>
                setSize(Number(e.target.value))
              }
              className="w-20 accent-indigo-600"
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
            />
            Auto Shape
          </label>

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
            title="Clear current page"
            onClick={() => {
              if (
                objects.length &&
                window.confirm("Clear this page?")
              ) clear();
            }}
            className="rounded-lg p-2 text-red-600"
          >
            <Trash2 size={19}/>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 border-b bg-white p-3">
        <ImageToolbar/>
        <PdfToolbar/>
      </div>

      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <div className="hidden md:block">
            <PageSidebar
              notebook={notebook}
              activePageId={page.id}
            />
          </div>
        )}

        <main className="min-w-0 flex-1 overflow-auto p-4 md:p-8">
          <DrawingCanvas
            exportRef={exportRef}
            template={page.template}
          />
        </main>
      </div>

      <footer className="border-t bg-white px-5 py-3 text-xs text-slate-500">
        {objects.length} objects • {notebook.pages.length} pages
        {" • "}Tool: {tool}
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

  const page = notebook.pages.find(
    p => p.id === pageId
  );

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
