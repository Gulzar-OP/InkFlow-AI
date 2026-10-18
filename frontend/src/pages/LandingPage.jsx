
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  PenTool, Sparkles, Cloud,
  Shapes, FileText, ArrowRight
} from "lucide-react";

const features = [
  {
    icon: PenTool,
    title: "Natural Handwriting",
    desc: "Write naturally using your XP-Pen tablet."
  },
  {
    icon: Shapes,
    title: "Smart Shapes",
    desc: "Convert rough sketches into clean shapes."
  },
  {
    icon: FileText,
    title: "PDF & Image Editing",
    desc: "Annotate PDFs and edit images in notes."
  },
  {
    icon: Sparkles,
    title: "AI Study Assistant",
    desc: "Understand and organize handwritten notes."
  },
  {
    icon: Cloud,
    title: "Cloud Sync",
    desc: "Keep your notes backed up on Google Drive."
  }
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold">
          <PenTool className="text-indigo-600" />
          InkFlow AI
        </Link>

        <Link
          to="/dashboard"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Open Workspace
        </Link>
      </nav>

      <main className="mx-auto max-w-7xl px-6">
        <section className="py-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="rounded-full bg-indigo-100 px-4 py-2 text-sm font-medium text-indigo-700">
              Your intelligent digital notebook
            </span>

            <h1 className="mx-auto mt-8 max-w-4xl text-5xl font-extrabold tracking-tight md:text-7xl">
              Your Ideas.
              <span className="text-indigo-600"> Your Canvas.</span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-500">
              Handwrite, sketch, annotate and organize your
              knowledge with a beautiful AI-powered workspace.
            </p>

            <Link
              to="/dashboard"
              className="mt-9 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-7 py-4 font-semibold text-white shadow-lg"
            >
              Start Creating <ArrowRight size={18} />
            </Link>
          </motion.div>
        </section>

        <section className="grid gap-5 pb-24 md:grid-cols-3">
          {features.map((feature, index) => {
            const Icon = feature.icon;

            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.08 }}
                className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm"
              >
                <Icon className="mb-5 text-indigo-600" size={30} />
                <h3 className="text-lg font-bold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {feature.desc}
                </p>
              </motion.div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
