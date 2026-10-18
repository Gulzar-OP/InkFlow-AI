
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Pen, Highlighter, Eraser, Lasso,
  Move, Shapes, Type, Smile, Ruler, Image,
  Undo2, Redo2, ZoomIn, ZoomOut, Trash2,
  Download, PanelLeft, Settings2, X,
  Maximize2, Minimize2, LoaderCircle,
} from "lucide-react";

import {
  EditorProvider,
  useEditor,
  PEN_PRESETS,
  STICKERS,
} from "../context/EditorContext";

import { useNotebooks } from "../context/NotebookContext";
import ShapePicker, { SHAPES } from "../components/editor/ShapePicker";
import PageSidebar from "../components/notebook/PageSidebar";
import DrawingCanvas from "../features/drawing/DrawingCanvas";
import ImageToolbar from "../features/images/ImageToolbar";
import PdfToolbar from "../features/pdf/PdfToolbar";
import { exportNotebookPdf } from "../features/pdf/exportPdf";

const TOOLS = [
  { id: "pen", Icon: Pen, label: "Pen" },
  { id: "highlighter", Icon: Highlighter, label: "Highlighter" },
  { id: "eraser", Icon: Eraser, label: "Eraser" },
  { id: "lasso", Icon: Lasso, label: "Lasso" },
  { id: "move", Icon: Move, label: "Move" },
  { id: "shape", Icon: Shapes, label: "Shapes" },
  { id: "ruler", Icon: Ruler, label: "Ruler" },
  { id: "text", Icon: Type, label: "Text" },
  { id: "sticker", Icon: Smile, label: "Stickers" },
  { id: "image", Icon: Image, label: "Images" },
];

const COLORS = [
  "#1e293b", "#2563eb", "#dc2626",
  "#16a34a", "#9333ea", "#f59e0b",
];

function ToolButton({ active, label, onClick, children }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
        active
          ? "bg-indigo-600 text-white"
          : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function SettingsPanel({ close }) {
  const editor = useEditor();

  const {
    tool, penType, setPenType,
    color, setColor, size, setSize,
    fontFamily, setFontFamily,
    fontSize, setFontSize,
    textBold, setTextBold,
    autoShape, setAutoShape,
    sticker, setSticker,
    selectedIds, scaleSelected, deleteSelected,
  } = editor;

  if (tool === "shape") {
    return <ShapePicker onClose={close} />;
  }

  return (
    <div className="w-[min(320px,calc(100vw-80px))] max-h-[75vh] space-y-4 overflow-y-auto rounded-2xl border bg-white p-4 shadow-xl">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">Tool Settings</h3>
        <button onClick={close} title="Close">
          <X size={17} />
        </button>
      </div>

      {["pen", "highlighter"].includes(tool) && (
        <label className="block text-xs">
          Pen Type
          <select
            value={tool === "highlighter" ? "highlighter" : penType}
            onChange={e => setPenType(e.target.value)}
            className="mt-2 w-full rounded-lg border p-2"
          >
            {Object.entries(PEN_PRESETS).map(([id, preset]) => (
              <option key={id} value={id}>{preset.label}</option>
            ))}
          </select>
        </label>
      )}

      {["pen", "highlighter", "ruler", "text"].includes(tool) && (
        <>
          <div className="flex flex-wrap gap-2">
            {COLORS.map(c => (
              <button
                key={c}
                title={c}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`h-7 w-7 rounded-full ${
                  color === c
                    ? "ring-2 ring-indigo-500 ring-offset-2"
                    : ""
                }`}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={e => setColor(e.target.value)}
              title="Custom color"
            />
          </div>
          <label className="block text-xs">
            Thickness: {size}px
            <input
              type="range"
              min="1"
              max="40"
              value={size}
              onChange={e => setSize(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </label>
        </>
      )}

      {tool === "pen" && (
        <label className="flex gap-2 text-xs">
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
          <select
            value={fontFamily}
            onChange={e => setFontFamily(e.target.value)}
            className="w-full rounded-lg border p-2 text-xs"
          >
            <option value="Arial">Arial</option>
            <option value="Georgia">Georgia</option>
            <option value="Courier New">Courier New</option>
            <option value="Comic Sans MS">Handwritten</option>
          </select>
          <label className="block text-xs">
            Font size: {fontSize}
            <input
              type="range"
              min="12"
              max="72"
              value={fontSize}
              onChange={e => setFontSize(Number(e.target.value))}
              className="w-full"
            />
          </label>
          <label className="flex gap-2 text-xs">
            <input
              type="checkbox"
              checked={textBold}
              onChange={e => setTextBold(e.target.checked)}
            />
            Bold
          </label>
          <p className="text-xs text-slate-500">
            A4 page par click karke type karo. Existing text
            double-click karke edit kar sakte ho.
          </p>
        </>
      )}

      {tool === "sticker" && (
        <div className="grid grid-cols-6 gap-2">
          {STICKERS.map(s => (
            <button
              key={s}
              onClick={() => setSticker(s)}
              className={`rounded-lg p-2 text-xl ${
                sticker === s
                  ? "bg-indigo-100 ring-2 ring-indigo-500"
                  : "bg-slate-50"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="space-y-2 border-t pt-3">
          <div className="text-xs font-semibold">
            {selectedIds.length} selected
          </div>
          <div className="flex gap-2">
            {[0.75, 1.25, 1.5].map(factor => (
              <button
                key={factor}
                onClick={() => scaleSelected(factor)}
                className="rounded-lg bg-slate-100 px-3 py-2 text-xs"
              >
                {Math.round(factor * 100)}%
              </button>
            ))}
          </div>
          <button
            onClick={deleteSelected}
            className="text-xs text-red-600"
          >
            Delete selection
          </button>
        </div>
      )}

      {tool === "image" && <ImageToolbar />}
    </div>
  );
}

function EditorWorkspace({ notebook, page }) {
  const [sidebar, setSidebar] = useState(false);
  const [settings, setSettings] = useState(false);
  const [assets, setAssets] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(null);

  const { saveStatus } = useNotebooks();
  const editor = useEditor();

  const {
    tool, setTool, shapeType,
    zoom, setZoom, objects,
    past, future, undo, redo, clear,
  } = editor;

  const activeShape = SHAPES.find(s => s.id === shapeType);
  const ActiveShapeIcon = activeShape?.Icon || Shapes;

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      console.error("Fullscreen failed", error);
    }
  }

  async function exportAllPages() {
    if (exporting) return;

    setExporting(true);
    setProgress(null);

    try {
      await exportNotebookPdf({
        ...notebook,
        pages: notebook.pages.map(p =>
          p.id === page.id ? { ...p, objects } : p
        ),
      }, setProgress);
    } catch (error) {
      alert(error.message);
    } finally {
      setExporting(false);
      setProgress(null);
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-100 text-slate-900">
      <header className="flex h-14 shrink-0 items-center justify-between border-b bg-white px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Link to="/dashboard" title="Dashboard" className="p-2">
            <ArrowLeft size={19}/>
          </Link>

          <ToolButton
            label="Toggle notebook pages"
            active={sidebar}
            onClick={() => setSidebar(s => !s)}
          >
            <PanelLeft size={19}/>
          </ToolButton>

          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold">
              {notebook.title}
            </h1>
            <p className="truncate text-[11px] text-slate-500">
              {page.title} • A4
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span className="hidden text-xs text-slate-500 md:block">
            {saveStatus === "saved" ? "Saved locally" : saveStatus}
          </span>

          <button
            title="Undo"
            disabled={!past.length}
            onClick={undo}
            className="p-2 disabled:opacity-30"
          >
            <Undo2 size={18}/>
          </button>
          <button
            title="Redo"
            disabled={!future.length}
            onClick={redo}
            className="p-2 disabled:opacity-30"
          >
            <Redo2 size={18}/>
          </button>
          <button
            title="Fullscreen"
            onClick={toggleFullscreen}
            className="p-2"
          >
            {fullscreen
              ? <Minimize2 size={18}/>
              : <Maximize2 size={18}/>}
          </button>

          <button
            disabled={exporting}
            onClick={exportAllPages}
            title="Export all notebook pages"
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs text-white disabled:opacity-50"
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

      <div className="relative flex min-h-0 flex-1">
        {sidebar && (
          <div className="absolute inset-y-0 left-0 z-30 w-64 bg-white shadow-xl md:relative">
            <PageSidebar
              notebook={notebook}
              activePageId={page.id}
            />
          </div>
        )}

        <aside className="z-20 flex w-13 shrink-0 flex-col items-center gap-1 border-r bg-white py-2">
          {TOOLS.map(({ id, Icon, label }) => {
            const DisplayIcon =
              id === "shape" ? ActiveShapeIcon : Icon;

            return (
              <ToolButton
                key={id}
                label={id === "shape" ? "Choose shape" : label}
                active={tool === id}
                onClick={() => {
                  setTool(id);
                  setSettings(true);
                  setAssets(false);
                }}
              >
                <DisplayIcon size={19}/>
              </ToolButton>
            );
          })}

          <div className="my-1 w-7 border-t"/>

          <ToolButton
            label="Tool settings"
            active={settings}
            onClick={() => {
              setSettings(v => !v);
              setAssets(false);
            }}
          >
            <Settings2 size={19}/>
          </ToolButton>

          <ToolButton
            label="Images and PDF"
            active={assets}
            onClick={() => {
              setAssets(v => !v);
              setSettings(false);
            }}
          >
            <Image size={19}/>
          </ToolButton>

          <ToolButton
            label="Clear page"
            active={false}
            onClick={() => {
              if (objects.length &&
                  window.confirm("Clear this page?")) {
                clear();
              }
            }}
          >
            <Trash2 size={18}/>
          </ToolButton>
        </aside>

        <main className="relative min-w-0 flex-1 overflow-auto p-3 md:p-6">
          <DrawingCanvas template={page.template}/>

          {settings && (
            <div className="sticky bottom-4 left-2 z-40 mt-2 w-fit md:absolute md:left-3 md:top-3 md:mt-0">
              <SettingsPanel close={() => setSettings(false)}/>
            </div>
          )}

          {assets && (
            <div className="absolute right-3 top-3 z-40 w-[min(330px,90%)] rounded-xl border bg-white p-4 shadow-xl">
              <div className="mb-3 flex justify-between">
                <strong className="text-sm">Insert Assets</strong>
                <button onClick={() => setAssets(false)}>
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

        <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full border bg-white px-4 py-2 shadow-lg">
          <button
            onClick={() => setZoom(z => Math.max(0.5, z - 0.25))}
            title="Zoom out"
          >
            <ZoomOut size={17}/>
          </button>
          <span className="min-w-11 text-center text-xs">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(z => Math.min(3, z + 0.25))}
            title="Zoom in"
          >
            <ZoomIn size={17}/>
          </button>
        </div>
      </div>

      <footer className="flex h-7 shrink-0 justify-between border-t bg-white px-4 text-[11px] text-slate-500">
        <span>{notebook.pages.length} pages</span>
        <span>{tool === "shape" ? activeShape?.label : tool}</span>
        <span>{objects.length} objects</span>
      </footer>
    </div>
  );
}

export default function EditorPage() {
  const { notebookId, pageId } = useParams();
  const { ready, getNotebook, updatePage } = useNotebooks();

  if (!ready) {
    return <div className="p-10">Loading notebook...</div>;
  }

  const notebook = getNotebook(notebookId);
  if (!notebook) return <Navigate to="/dashboard" replace/>;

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
        updatePage(notebook.id, page.id, { objects })
      }
    >
      <EditorWorkspace notebook={notebook} page={page}/>
    </EditorProvider>
  );
}
