
import { useNavigate } from "react-router-dom";

import {
  Plus,
  Copy,
  Trash2,
  ChevronUp,
  ChevronDown,
  FileText,
} from "lucide-react";

import { useNotebooks } from "../../context/NotebookContext";

const TEMPLATES = [
  "blank",
  "ruled",
  "grid",
  "dotted",
];

export default function PageSidebar({
  notebook,
  activePageId,
}) {
  const navigate = useNavigate();

  const {
    addPage,
    duplicatePage,
    deletePage,
    movePage,
    updatePage,
  } = useNotebooks();

  function openPage(pageId) {
    navigate(`/editor/${notebook.id}/${pageId}`);
  }

  function handleAddPage() {
    const page = addPage(notebook.id, "blank");

    if (page) openPage(page.id);
  }

  function handleDuplicate(pageId) {
    duplicatePage(notebook.id, pageId);
  }

  function handleDelete(pageId) {
    if (notebook.pages.length === 1) {
      alert("Notebook must have at least one page.");
      return;
    }

    if (!window.confirm("Delete this page?")) return;

    const index = notebook.pages.findIndex(
      page => page.id === pageId
    );

    const nextPage =
      notebook.pages[index + 1] ||
      notebook.pages[index - 1];

    deletePage(notebook.id, pageId);

    if (pageId === activePageId && nextPage) {
      openPage(nextPage.id);
    }
  }

  return (
    <aside className="w-64 shrink-0 border-r border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-4">
        <h2 className="font-bold text-slate-800">
          Pages
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          {notebook.pages.length} A4 pages
        </p>

        <button
          onClick={handleAddPage}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white"
        >
          <Plus size={16}/>
          Add Page
        </button>
      </div>

      <div className="max-h-[calc(100vh-220px)] space-y-3 overflow-y-auto p-3">
        {notebook.pages.map((page, index) => {
          const active = page.id === activePageId;

          return (
            <div
              key={page.id}
              className={`rounded-xl border p-3 ${
                active
                  ? "border-indigo-300 bg-indigo-50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <button
                onClick={() => openPage(page.id)}
                className="flex w-full items-center gap-3 text-left"
              >
                <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded border border-slate-200 bg-white shadow-sm">
                  <FileText
                    size={20}
                    className="text-slate-400"
                  />
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {page.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    Page {index + 1}
                  </p>
                  <p className="text-xs text-slate-400">
                    {page.objects.length} objects
                  </p>
                </div>
              </button>

              {active && (
                <select
                  value={page.template}
                  onChange={e =>
                    updatePage(
                      notebook.id,
                      page.id,
                      { template: e.target.value }
                    )
                  }
                  className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                >
                  {TEMPLATES.map(template => (
                    <option key={template} value={template}>
                      {template.charAt(0).toUpperCase() +
                        template.slice(1)}
                    </option>
                  ))}
                </select>
              )}

              <div className="mt-3 flex items-center justify-between">
                <button
                  title="Move up"
                  disabled={index === 0}
                  onClick={() =>
                    movePage(notebook.id, page.id, -1)
                  }
                  className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
                >
                  <ChevronUp size={16}/>
                </button>

                <button
                  title="Move down"
                  disabled={index === notebook.pages.length - 1}
                  onClick={() =>
                    movePage(notebook.id, page.id, 1)
                  }
                  className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
                >
                  <ChevronDown size={16}/>
                </button>

                <button
                  title="Duplicate page"
                  onClick={() => handleDuplicate(page.id)}
                  className="rounded p-1 hover:bg-slate-100"
                >
                  <Copy size={16}/>
                </button>

                <button
                  title="Delete page"
                  disabled={notebook.pages.length === 1}
                  onClick={() => handleDelete(page.id)}
                  className="rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-30"
                >
                  <Trash2 size={16}/>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
