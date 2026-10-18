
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
  Type,
  Smile,
  Ruler,
  Image as ImageIcon,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Trash2,
  Download,
  PanelLeft,
  Maximize2,
  Minimize2,
  Settings2,
  ChevronDown,
  Scaling,
  X,
  LoaderCircle,
  Plus,
} from "lucide-react";

import {
  EditorProvider,
  PEN_PRESETS,
  STICKERS,
  useEditor,
} from "../context/EditorContext";

import { useNotebooks } from "../context/NotebookContext";
import DrawingCanvas from "../features/drawing/DrawingCanvas";
import ImageToolbar from "../features/images/ImageToolbar";
import PdfToolbar from "../features/pdf/PdfToolbar";
import PageSidebar from "../components/notebook/PageSidebar";
import { exportNotebookPdf } from "../features/pdf/exportPdf";

const TOOLS = [
  { id: "pen", label: "Pen", Icon: Pen },
  { id: "highlighter", label: "Highlighter", Icon: Highlighter },
  { id: "eraser", label: "Eraser", Icon: Eraser },
  { id: "lasso", label: "Lasso Select", Icon: Lasso },
  { id: "move", label: "Move Selection", Icon: Move },
  { id: "shape", label: "Shapes", Icon: Shapes },
  { id: "ruler", label: "Ruler", Icon: Ruler },
  { id: "text", label: "Text", Icon: Type },
  { id: "sticker", label: "Stickers", Icon: Smile },
  { id: "image", label: "Images", Icon: ImageIcon },
];

const SHAPES = [
  ["rectangle", "Rectangle"],
  ["circle", "Circle"],
  ["ellipse", "Ellipse"],
  ["triangle", "Triangle"],
  ["line", "Straight Line"],
  ["arrow", "Arrow"],
];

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

function SmallButton({
  title,
  children,
  onClick,
  disabled = false,
  active = false,
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
        active
          ? "bg-indigo-600 text-white"
          : "text-slate-600 hover:bg-slate-100"
      } disabled:opacity-30`}
    >
      {children}
    </button>
  );
}

function ToolSettings() {
  const {
    tool,
    setTool,
    penType,
    setPenType,
    color,
    setColor,
    size,
    setSize,
    shapeType,
    setShapeType,
    shapeFill,
    setShapeFill,
    fillColor,
    setFillColor,
    autoShape,
    setAutoShape,
    fontSize,
    setFontSize,
    fontFamily,
    setFontFamily,
    textBold,
    setTextBold,
    sticker,
    setSticker,
    selectedIds,
    scaleSelected,
    deleteSelected,
  } = useEditor();

  const isPen = ["pen", "highlighter"].includes(tool);
  const showDrawingSettings = [
    "pen", "highlighter", "shape", "ruler", "text"
  ].includes(tool);

  return (
    <div className="w-[min(340px,calc(100vw-96px))] max-h-[70vh] overflow-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold">
          {TOOLS.find(t => t.id === tool)?.label || "Tool"} Settings
        </h3>
        <Settings2 size={16} className="text-slate-400"/>
      </div>

      <div className="space-y-4">
        {isPen && (
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-500">
              Pen Type
            </label>

            <select
              value={tool === "highlighter" ? "highlighter" : penType}
              onChange={e => setPenType(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {Object.entries(PEN_PRESETS).map(
                ([id, preset]) => (
                  <option key={id} value={id}>
                    {preset.label}
                  </option>
                )
              )}
            </select>
          </div>
        )}

        {tool === "shape" && (
          <>
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-500">
                Shape Type
              </label>

              <select
                value={shapeType}
                onChange={e => setShapeType(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {SHAPES.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={shapeFill}
                onChange={e => setShapeFill(e.target.checked)}
              />
              Fill shape
            </label>

            {shapeFill && (
              <label className="flex items-center justify-between text-sm">
                Fill Color
                <input
                  type="color"
                  value={fillColor}
                  onChange={e => setFillColor(e.target.value)}
                />
              </label>
            )}
          </>
        )}

        {showDrawingSettings && (
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-500">
              Ink Color
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {COLORS.map(c => (
                <button
                  key={c}
                  title={c}
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`h-7 w-7 rounded-full border border-slate-300 ${
                    color === c
                      ? "ring-2 ring-indigo-500 ring-offset-2"
                      : ""
                  }`}
                />
              ))}

              <input
                type="color"
                title="Custom color"
                value={color}
                onChange={e => setColor(e.target.value)}
                className="h-8 w-8"
              />
            </div>
          </div>
        )}

        {["pen", "highlighter", "shape", "ruler"].includes(tool) && (
          <label className="block text-xs">
            <span className="mb-2 flex justify-between">
              <span>Thickness</span>
              <span>{size} px</span>
            </span>

            <input
              type="range"
              min="1"
              max="40"
              value={size}
              onChange={e => setSize(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </label>
        )}

        {tool === "pen" && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoShape}
              onChange={e => setAutoShape(e.target.checked)}
            />
            Auto shape recognition
          </label>
        )}

        {tool === "text" && (
          <>
            <label className="block text-xs">
              Font family
              <select
                value={fontFamily}
                onChange={e => setFontFamily(e.target.value)}
                className="mt-2 w-full rounded-lg border p-2 text-sm"
              >
                <option value="Arial">Arial</option>
                <option value="Georgia">Georgia</option>
                <option value="Courier New">Courier New</option>
                <option value="Comic Sans MS">Handwritten Style</option>
              </select>
            </label>

            <label className="block text-xs">
              Font Size: {fontSize}
              <input
                type="range"
                min="12"
                max="72"
                value={fontSize}
                onChange={e => setFontSize(Number(e.target.value))}
                className="mt-2 w-full accent-indigo-600"
              />
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={textBold}
                onChange={e => setTextBold(e.target.checked)}
              />
              Bold
            </label>

            <p className="text-xs text-slate-500">
              Page par click karke directly type karo.
              Existing text par click se edit hoga.
            </p>
          </>
        )}

        {tool === "sticker" && (
          <>
            <p className="text-xs text-slate-500">
              Sticker choose karke page par click karo.
            </p>

            <div className="grid grid-cols-6 gap-2">
              {STICKERS.map(emoji => (
                <button
                  key={emoji}
                  onClick={() => setSticker(emoji)}
                  className={`flex h-10 items-center justify-center rounded-lg text-xl ${
                    sticker === emoji
                      ? "bg-indigo-100 ring-2 ring-indigo-500"
                      : "hover:bg-slate-100"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </>
        )}

        {selectedIds.length > 0 && (
          <div className="space-y-3 border-t pt-4">
            <h4 className="text-sm font-bold">
              Scale Selection ({selectedIds.length})
            </h4>

            <div className="flex flex-wrap gap-2">
              {[
                [0.5, "50%"],
                [0.75, "75%"],
                [1.25, "125%"],
                [1.5, "150%"],
                [2, "200%"],
              ].map(([factor, label]) => (
                <button
                  key={label}
                  onClick={() => scaleSelected(factor)}
                  className="rounded-lg bg-slate-100 px-3 py-2 text-xs hover:bg-indigo-100"
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              onClick={deleteSelected}
              className="flex items-center gap-2 text-sm text-red-600"
            >
              <Trash2 size={16}/>
              Delete selected
            </button>
          </div>
        )}

        {tool === "image" && <ImageToolbar/>}
      </div>
    </div>
  );
}

function EditorWorkspace({ notebook, page }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(null);

  const { saveStatus, addPage } = useNotebooks();

  const {
    tool,
    setTool,
    zoom,
    setZoom,
    objects,
    selectedIds,
    past,
    future,
    undo,
    redo,
    clear,
    scaleSelected,
  } = useEditor();

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch (error) {
      console.error("Fullscreen not available:", error);
    }
  }

  async function exportNotebook() {
    if (exporting) return;

    setExporting(true);
    setProgress(null);

    try {
      const snapshot = {
        ...notebook,
        pages: notebook.pages.map(item =>
          item.id === page.id
            ? { ...item, objects }
            : item
        ),
      };

      await exportNotebookPdf(snapshot, setProgress);
    } catch (error) {
      alert(`Export failed: ${error.message}`);
    } finally {
      setExporting(false);
      setProgress(null);
    }
  }

  function createPage() {
    const pageCreated = addPage(notebook.id, "blank");

    if (pageCreated) {
      window.location.hash = "";
      // PageSidebar provides regular page navigation.
      // Here we only create a page without changing route.
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-100 text-slate-900">
      {/* Slim header */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 md:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/dashboard"
            title="Dashboard"
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <ArrowLeft size={18}/>
          </Link>

          <SmallButton
            title="Toggle pages"
            active={sidebarOpen}
            onClick={() => setSidebarOpen(v => !v)}
          >
            <PanelLeft size={18}/>
          </SmallButton>

          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold">
              {notebook.title}
            </h1>
            <p className="truncate text-[11px] text-slate-500">
              {page.title} • A4
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <span className="mr-2 hidden text-xs text-slate-500 md:block">
            {saveStatus === "saved"
              ? "Saved locally"
              : saveStatus === "error"
                ? "Save error"
                : "Saving..."}
          </span>

          <SmallButton
            title="Undo"
            disabled={!past.length}
            onClick={undo}
          >
            <Undo2 size={18}/>
          </SmallButton>

          <SmallButton
            title="Redo"
            disabled={!future.length}
            onClick={redo}
          >
            <Redo2 size={18}/>
          </SmallButton>

          <SmallButton
            title="Fullscreen"
            onClick={toggleFullscreen}
          >
            {fullscreen
              ? <Minimize2 size={18}/>
              : <Maximize2 size={18}/>}
          </SmallButton>

          <button
            onClick={exportNotebook}
            disabled={exporting}
            title="Export all notebook pages"
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {exporting
              ? <LoaderCircle size={16} className="animate-spin"/>
              : <Download size={16}/>}

            <span className="hidden sm:inline">
              {exporting
                ? `${progress?.current || 1}/${progress?.total || notebook.pages.length}`
                : "Export PDF"}
            </span>
          </button>
        </div>
      </header>

      {/* Workspace */}
      <div className="relative flex min-h-0 flex-1">
        {/* Collapsible page panel */}
        {sidebarOpen && (
          <div className="absolute inset-y-0 left-0 z-20 w-64 shadow-xl md:relative md:shadow-none">
            <PageSidebar
              notebook={notebook}
              activePageId={page.id}
            />
          </div>
        )}

        {/* Compact tool dock */}
        <aside className="z-10 flex w-13 shrink-0 flex-col items-center gap-1 border-r border-slate-200 bg-white py-3">
          {TOOLS.map(({ id, label, Icon }) => (
            <SmallButton
              key={id}
              title={label}
              active={tool === id}
              onClick={() => {
                setTool(id);
                setSettingsOpen(true);
              }}
            >
              <Icon size={19}/>
            </SmallButton>
          ))}

          <div className="my-2 w-7 border-t"/>

          <SmallButton
            title="Tool settings"
            active={settingsOpen}
            onClick={() => setSettingsOpen(v => !v)}
          >
            <Settings2 size={19}/>
          </SmallButton>

          <SmallButton
            title="Images and PDF"
            active={assetsOpen}
            onClick={() => setAssetsOpen(v => !v)}
          >
            <Plus size={19}/>
          </SmallButton>

          <SmallButton
            title="Clear page"
            onClick={() => {
              if (
                objects.length &&
                window.confirm("Clear this page?")
              ) {
                clear();
              }
            }}
          >
            <Trash2 size={18}/>
          </SmallButton>
        </aside>

        {/* Notebook canvas */}
        <main className="relative min-w-0 flex-1 overflow-auto p-3 md:p-6">
          <DrawingCanvas template={page.template}/>

          {/* Floating tool settings */}
          {settingsOpen && (
            <div className="fixed left-16 top-20 z-40 md:absolute md:left-3 md:top-3">
              <div className="relative">
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="absolute right-2 top-2 z-10 rounded-lg p-1 hover:bg-slate-100"
                >
                  <X size={16}/>
                </button>
                <ToolSettings/>
              </div>
            </div>
          )}

          {/* Asset tools */}
          {assetsOpen && (
            <div className="absolute right-3 top-3 z-30 w-[min(330px,calc(100%-24px))] rounded-xl border bg-white p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  Insert Assets
                </h3>
                <button onClick={() => setAssetsOpen(false)}>
                  <X size={16}/>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <ImageToolbar/>
                <PdfToolbar/>
              </div>
            </div>
          )}
        </main>

        {/* Bottom compact floating controls */}
        <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
          {selectedIds.length > 0 ? (
            <>
              <Scaling size={17} className="text-indigo-600"/>
              <button
                onClick={() => scaleSelected(0.8)}
                className="text-xs font-medium"
              >
                80%
              </button>
              <button
                onClick={() => scaleSelected(1.2)}
                className="text-xs font-medium"
              >
                120%
              </button>
            </>
          ) : (
            <>
              <button
                title="Zoom out"
                onClick={() =>
                  setZoom(z => Math.max(0.5, z - 0.25))
                }
              >
                <ZoomOut size={17}/>
              </button>

              <span className="min-w-11 text-center text-xs">
                {Math.round(zoom * 100)}%
              </span>

              <button
                title="Zoom in"
                onClick={() =>
                  setZoom(z => Math.min(3, z + 0.25))
                }
              >
                <ZoomIn size={17}/>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex h-7 shrink-0 items-center justify-between border-t bg-white px-4 text-[11px] text-slate-500">
        <span>{notebook.pages.length} pages</span>
        <span>{tool}</span>
        <span>{objects.length} objects</span>
      </div>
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
      <EditorWorkspace notebook={notebook} page={page}/>
    </EditorProvider>
  );
}
