
import { useRef } from "react";

import {
  ImagePlus,
  Copy,
  Trash2,
  FlipHorizontal,
  FlipVertical,
  RotateCcw,
} from "lucide-react";

import { useEditor } from "../../context/EditorContext";
import { readImageFile } from "./imageUtils";

export default function ImageToolbar() {
  const inputRef = useRef(null);

  const {
    objects,
    add,
    updateObject,
    deleteObject,
    duplicateObject,
    selectedImageId,
    setSelectedImageId,
    setTool,
  } = useEditor();

  const selected = objects.find(
    obj =>
      obj.id === selectedImageId &&
      obj.type === "image"
  );

  const editable = selected && !selected.locked;

  async function handleUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const image = await readImageFile(file);

      // Image coordinates use its center
      image.x += image.width / 2;
      image.y += image.height / 2;

      add(image);
      setTool("image");
      setSelectedImageId(image.id);
    } catch (error) {
      alert(error.message);
    }

    event.target.value = "";
  }

  function modify(changes) {
    if (!editable) return;

    updateObject({
      ...selected,
      ...changes,
    });
  }

  function removeSelected() {
    if (!editable) return;

    deleteObject(selected.id);
    setSelectedImageId(null);
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <input
        ref={inputRef}
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleUpload}
      />

      <button
        onClick={() => inputRef.current?.click()}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm text-white"
      >
        <ImagePlus size={17} />
        Add Image
      </button>

      {editable && (
        <>
          <label className="flex items-center gap-2 text-sm">
            Opacity

            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={selected.opacity ?? 1}
              onChange={e => modify({
                opacity: Number(e.target.value),
              })}
              className="w-24 accent-indigo-600"
            />

            {Math.round(
              (selected.opacity ?? 1) * 100
            )}%
          </label>

          <button
            title="Flip horizontally"
            onClick={() => modify({
              flipX: !selected.flipX,
            })}
            className="rounded-lg bg-slate-100 p-2"
          >
            <FlipHorizontal size={18} />
          </button>

          <button
            title="Flip vertically"
            onClick={() => modify({
              flipY: !selected.flipY,
            })}
            className="rounded-lg bg-slate-100 p-2"
          >
            <FlipVertical size={18} />
          </button>

          <button
            title="Reset rotation"
            onClick={() => modify({ rotation: 0 })}
            className="rounded-lg bg-slate-100 p-2"
          >
            <RotateCcw size={18} />
          </button>

          <button
            title="Duplicate image"
            onClick={() => duplicateObject(selected)}
            className="rounded-lg bg-slate-100 p-2"
          >
            <Copy size={18} />
          </button>

          <button
            title="Delete image"
            onClick={removeSelected}
            className="rounded-lg bg-red-50 p-2 text-red-600"
          >
            <Trash2 size={18} />
          </button>
        </>
      )}
    </div>
  );
}
