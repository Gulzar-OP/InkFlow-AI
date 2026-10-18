
import { useRef, useState } from "react";
import { FileUp, LoaderCircle } from "lucide-react";

import { useEditor } from "../../context/EditorContext";
import { importPdfFirstPage } from "./pdfUtils";

export default function PdfToolbar() {
  const inputRef = useRef(null);
  const [loading, setLoading] = useState(false);

  const {
    objects,
    addBackground,
  } = useEditor();

  async function handleImport(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setLoading(true);

    try {
      const background =
        await importPdfFirstPage(file);

      const hasBackground = objects.some(
        obj => obj.source === "pdf-background"
      );

      if (hasBackground) {
        alert(
          "A PDF background already exists. Clear the page before importing another PDF."
        );
        return;
      }

      addBackground(background);

      alert(
        `Imported page 1 of ${background.totalPages}`
      );
    } catch (error) {
      console.error(error);
      alert(error.message);
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        hidden
        onChange={handleImport}
      />

      <button
        disabled={loading}
        onClick={() => inputRef.current?.click()}
        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm disabled:opacity-50"
      >
        {loading ? (
          <LoaderCircle
            size={17}
            className="animate-spin"
          />
        ) : (
          <FileUp size={17}/>
        )}

        {loading ? "Importing..." : "Import PDF"}
      </button>
    </>
  );
}
