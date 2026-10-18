
import {
  BringToFront,
  SendToBack,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Grid3X3,
  Magnet,
  X,
} from "lucide-react";

import { useEditor } from "../../context/EditorContext";
import { reorderObjects } from "../../features/drawing/shapeEditorUtils";

export default function ShapeArrangePanel({
  snapEnabled,
  setSnapEnabled,
  onDuplicate,
  onClose,
}) {
  const {
    objects,
    selectedIds,
    replace,
    deleteSelected,
  } = useEditor();

  if (!selectedIds.length) return null;

  function reorder(direction) {
    replace(
      reorderObjects(objects, selectedIds, direction)
    );
  }

  const actions = [
    ["front", BringToFront, "Bring to front"],
    ["forward", ArrowUp, "Bring forward"],
    ["backward", ArrowDown, "Send backward"],
    ["back", SendToBack, "Send to back"],
  ];

  return (
    <div className="flex max-w-[95vw] flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
      <span className="px-2 text-xs font-medium text-indigo-700">
        {selectedIds.length} selected
      </span>

      <div className="mx-1 h-6 w-px bg-slate-200"/>

      {actions.map(([id, Icon, title]) => (
        <button
          key={id}
          title={title}
          onClick={() => reorder(id)}
          className="rounded-lg p-2 hover:bg-slate-100"
        >
          <Icon size={17}/>
        </button>
      ))}

      <button
        onClick={onDuplicate}
        title="Duplicate selected shapes"
        className="rounded-lg p-2 hover:bg-slate-100"
      >
        <Copy size={17}/>
      </button>

      <button
        onClick={deleteSelected}
        title="Delete selected"
        className="rounded-lg p-2 text-red-600 hover:bg-red-50"
      >
        <Trash2 size={17}/>
      </button>

      <div className="mx-1 h-6 w-px bg-slate-200"/>

      <button
        title="Toggle snap to grid"
        onClick={() => setSnapEnabled(v => !v)}
        className={`rounded-lg p-2 ${
          snapEnabled
            ? "bg-indigo-100 text-indigo-700"
            : "hover:bg-slate-100"
        }`}
      >
        {snapEnabled
          ? <Magnet size={17}/>
          : <Grid3X3 size={17}/>}
      </button>

      <button
        onClick={onClose}
        title="Deselect"
        className="rounded-lg p-2 hover:bg-slate-100"
      >
        <X size={17}/>
      </button>
    </div>
  );
}
