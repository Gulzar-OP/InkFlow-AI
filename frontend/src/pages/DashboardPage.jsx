
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen, Plus, Search,
  Settings, Home, PenTool
} from "lucide-react";
import { motion } from "motion/react";

const notebooks = [
  {
    id: "1",
    name: "Data Structures",
    subject: "DSA",
    pages: 24,
    color: "bg-blue-100"
  },
  {
    id: "2",
    name: "Machine Learning",
    subject: "AI / ML",
    pages: 12,
    color: "bg-purple-100"
  },
  {
    id: "3",
    name: "DBMS Notes",
    subject: "Computer Science",
    pages: 18,
    color: "bg-amber-100"
  }
];

export default function DashboardPage() {
  const [search, setSearch] = useState("");

  const filtered = notebooks.filter(note =>
    note.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-6 md:block">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold">
          <PenTool className="text-indigo-600" />
          InkFlow AI
        </Link>

        <div className="mt-12 space-y-3">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-xl bg-indigo-50 px-4 py-3 text-indigo-700"
          >
            <Home size={19} /> Dashboard
          </Link>
          <Link
            to="/editor"
            className="flex items-center gap-3 px-4 py-3 text-slate-600"
          >
            <BookOpen size={19} /> Editor
          </Link>
          <div className="flex items-center gap-3 px-4 py-3 text-slate-400">
            <Settings size={19} /> Settings — coming soon
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-6 md:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-indigo-600">My Workspace</p>
            <h1 className="mt-2 text-3xl font-bold">Your Notebooks</h1>
            <p className="mt-2 text-slate-500">
              Everything you create, in one place.
            </p>
          </div>

          <Link
            to="/editor"
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-medium text-white"
          >
            <Plus size={18} /> New Note
          </Link>
        </div>

        <div className="mt-10 flex max-w-lg items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <Search size={18} className="text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search notebooks..."
            className="w-full outline-none"
          />
        </div>

        <div className="mt-9 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((note, index) => (
            <motion.div
              key={note.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
            >
              <Link
                to="/editor"
                className="block overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-lg"
              >
                <div className={`flex h-40 items-center justify-center ${note.color}`}>
                  <BookOpen size={66} className="text-slate-600" />
                </div>
                <div className="p-5">
                  <h3 className="font-bold">{note.name}</h3>
                  <p className="mt-2 text-sm text-slate-500">
                    {note.subject} • {note.pages} demo pages
                  </p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
}
