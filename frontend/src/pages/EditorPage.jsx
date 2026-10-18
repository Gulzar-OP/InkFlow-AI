
import { Link } from "react-router-dom";
import {
  ArrowLeft, Pen, Eraser, Shapes,
  ImagePlus, Type, Undo2, Redo2,
  Download, CloudUpload
} from "lucide-react";

const tools = [
  { name: "Pen", Icon: Pen },
  { name: "Eraser", Icon: Eraser },
  { name: "Shapes", Icon: Shapes },
  { name: "Image", Icon: ImagePlus },
  { name: "Text", Icon: Type },
  { name: "Undo", Icon: Undo2 },
  { name: "Redo", Icon: Redo2 }
];

export default function EditorPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-5 py-4">
        <div className="flex items-center gap-4">
          <Link to="/dashboard">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="font-bold">Untitled Notebook</h1>
            <p className="text-xs text-slate-500">Page 1 • A4 Portrait</p>
          </div>
        </div>

        <div className="flex gap-3 text-slate-500">
          <span title="Cloud sync coming soon">
            <CloudUpload size={20} />
          </span>
          <span title="PDF export coming soon">
            <Download size={20} />
          </span>
        </div>
      </header>

      <div className="flex justify-center border-b bg-white px-3 py-3">
        <div className="flex flex-wrap justify-center gap-2">
          {tools.map(({ name, Icon }) => (
            <button
              key={name}
              disabled
              title={`${name} coming soon`}
              className="flex h-11 w-11 cursor-not-allowed items-center justify-center rounded-xl bg-slate-100 text-slate-400"
            >
              <Icon size={19} />
            </button>
          ))}
        </div>
      </div>

      <main className="flex-1 overflow-auto p-4 md:p-10">
        <div
          className="mx-auto w-full max-w-[794px] border border-slate-200 bg-white shadow-xl"
          style={{ aspectRatio: "210 / 297" }}
        >
          <div className="p-8 text-slate-300">
            Start writing here — drawing engine coming next.
          </div>
        </div>
      </main>
    </div>
  );
}
