
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";

import {
  BookOpen,
  Plus,
  Search,
  PenTool,
  Trash2,
  Pencil,
  Home,
  FileText,
} from "lucide-react";

import { useNotebooks } from "../context/NotebookContext";

export default function DashboardPage() {
  const navigate = useNavigate();

  const {
    notebooks,
    ready,
    createNewNotebook,
    renameNotebook,
    deleteNotebook,
    saveStatus,
  } = useNotebooks();

  const [search, setSearch] = useState("");

  function handleCreate() {
    const title = window.prompt(
      "Notebook name:",
      "Untitled Notebook"
    );

    if (title === null) return;

    const notebook = createNewNotebook(
      title.trim() || "Untitled Notebook"
    );

    navigate(
      `/editor/${notebook.id}/${notebook.pages[0].id}`
    );
  }

  function handleRename(notebook) {
    const title = window.prompt(
      "Rename notebook:",
      notebook.title
    );

    if (!title?.trim()) return;

    renameNotebook(notebook.id, title.trim());
  }

  function handleDelete(notebook) {
    if (
      !window.confirm(
        `Delete "${notebook.title}" and all its pages?`
      )
    ) return;

    deleteNotebook(notebook.id);
  }

  const filtered = notebooks.filter(nb =>
    nb.title.toLowerCase().includes(
      search.toLowerCase()
    )
  );

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-slate-500">
          Loading your workspace...
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-6 md:block">
        <Link
          to="/"
          className="flex items-center gap-2 text-xl font-bold"
        >
          <PenTool className="text-indigo-600"/>
          InkFlow AI
        </Link>

        <div className="mt-12 space-y-3">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-xl bg-indigo-50 px-4 py-3 text-indigo-700"
          >
            <Home size={19}/>
            Dashboard
          </Link>

          <div className="flex items-center gap-3 px-4 py-3 text-slate-500">
            <BookOpen size={19}/>
            My Notebooks
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-6 md:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-indigo-600">
              Personal Workspace
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              My Notebooks
            </h1>

            <p className="mt-2 text-slate-500">
              All your handwritten notes in one place.
            </p>

            <p className="mt-2 text-xs text-slate-400">
              IndexedDB: {saveStatus}
            </p>
          </div>

          <button
            onClick={handleCreate}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white"
          >
            <Plus size={18}/>
            New Notebook
          </button>
        </div>

        <div className="mt-10 flex max-w-lg items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <Search size={18} className="text-slate-400"/>

          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search notebooks..."
            className="w-full outline-none"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <BookOpen
              size={40}
              className="mx-auto text-slate-400"
            />

            <h2 className="mt-4 font-bold">
              No notebooks found
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Create a notebook or change your search.
            </p>
          </div>
        ) : (
          <div className="mt-9 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((notebook, index) => {
              const firstPage = notebook.pages[0];

              return (
                <motion.div
                  key={notebook.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06 }}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <Link
                    to={`/editor/${notebook.id}/${firstPage.id}`}
                    className="block"
                  >
                    <div className="flex h-40 items-center justify-center bg-indigo-50">
                      <BookOpen
                        size={66}
                        className="text-indigo-500"
                      />
                    </div>

                    <div className="p-5">
                      <h3 className="truncate text-lg font-bold">
                        {notebook.title}
                      </h3>

                      <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                        <FileText size={15}/>
                        {notebook.pages.length} pages
                      </p>

                      <p className="mt-2 text-xs text-slate-400">
                        Updated: {
                          new Date(
                            notebook.updatedAt
                          ).toLocaleDateString()
                        }
                      </p>
                    </div>
                  </Link>

                  <div className="flex justify-end gap-2 border-t p-3">
                    <button
                      onClick={() => handleRename(notebook)}
                      title="Rename"
                      className="rounded-lg p-2 hover:bg-slate-100"
                    >
                      <Pencil size={17}/>
                    </button>

                    <button
                      onClick={() => handleDelete(notebook)}
                      title="Delete"
                      className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={17}/>
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
