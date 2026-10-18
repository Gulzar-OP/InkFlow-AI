
import {
  Square, SquareRoundCorner, Circle, CircleDot,
  Triangle, Diamond, Pentagon, Hexagon,
  Star, Heart, Minus, ArrowRight, MoveHorizontal,
  Check, X, Cloud, MessageSquare, Database,
  Cylinder, Shapes, Palette
} from "lucide-react";

import { useEditor } from "../../context/EditorContext";

export const SHAPES = [
  { id: "rectangle", Icon: Square, label: "Rectangle" },
  { id: "rounded-rectangle", Icon: SquareRoundCorner, label: "Rounded Rectangle" },
  { id: "circle", Icon: Circle, label: "Circle" },
  { id: "ellipse", Icon: CircleDot, label: "Ellipse" },
  { id: "triangle", Icon: Triangle, label: "Triangle" },
  { id: "diamond", Icon: Diamond, label: "Diamond" },
  { id: "pentagon", Icon: Pentagon, label: "Pentagon" },
  { id: "hexagon", Icon: Hexagon, label: "Hexagon" },
  { id: "star", Icon: Star, label: "Star" },
  { id: "heart", Icon: Heart, label: "Heart" },
  { id: "line", Icon: Minus, label: "Line" },
  { id: "arrow", Icon: ArrowRight, label: "Arrow" },
  { id: "double-arrow", Icon: MoveHorizontal, label: "Double Arrow" },
  { id: "check", Icon: Check, label: "Check" },
  { id: "cross", Icon: X, label: "Cross" },
  { id: "cloud", Icon: Cloud, label: "Cloud" },
  { id: "speech-bubble", Icon: MessageSquare, label: "Speech Bubble" },
  { id: "database", Icon: Database, label: "Database" },
  { id: "cylinder", Icon: Cylinder, label: "Cylinder" },
//   { id: "Diamond", Icon: Diamond, label: "Diamond" },
];

const COLORS = [
  "#1e293b", "#2563eb", "#dc2626",
  "#16a34a", "#9333ea", "#f59e0b",
  "#ec4899", "#ffffff"
];

export default function ShapePicker({ onClose }) {
  const {
    shapeType,
    setShapeType,
    setTool,
    color,
    setColor,
    size,
    setSize,
    shapeFill,
    setShapeFill,
    fillColor,
    setFillColor,
  } = useEditor();

  function selectShape(id) {
    setShapeType(id);
    setTool("shape");
    onClose?.();
  }

  return (
    <div className="w-[min(320px,calc(100vw-80px))] rounded-2xl border border-slate-200 bg-white p-3 text-slate-800 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shapes size={17} className="text-indigo-600" />
          <h3 className="text-sm font-bold">Shape Library</h3>
        </div>
        <span className="text-[11px] text-slate-400">
          {SHAPES.length} shapes
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {SHAPES.map(({ id, Icon, label }) => (
          <button
            type="button"
            key={id}
            title={label}
            aria-label={label}
            aria-pressed={shapeType === id}
            onClick={() => selectShape(id)}
            className={`flex aspect-square items-center justify-center rounded-xl border transition ${
              shapeType === id
                ? "border-indigo-500 bg-indigo-100 text-indigo-700"
                : "border-transparent bg-slate-50 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50"
            }`}
          >
            <Icon size={22} strokeWidth={1.8} />
          </button>
        ))}
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="mb-2 flex items-center gap-2">
          <Palette size={15} className="text-slate-500" />
          <span className="text-xs font-semibold">Appearance</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {COLORS.map(value => (
            <button
              type="button"
              key={value}
              title={value}
              onClick={() => setColor(value)}
              style={{ backgroundColor: value }}
              className={`h-7 w-7 rounded-full border border-slate-300 ${
                color === value
                  ? "ring-2 ring-indigo-500 ring-offset-2"
                  : ""
              }`}
            />
          ))}
          <input
            type="color"
            title="Custom outline color"
            value={color}
            onChange={e => setColor(e.target.value)}
            className="h-8 w-8 cursor-pointer"
          />
        </div>

        <label className="mt-3 flex items-center justify-between gap-3 text-xs">
          <span>Outline thickness: {size}px</span>
          <input
            type="range"
            min="1"
            max="20"
            value={size}
            onChange={e => setSize(Number(e.target.value))}
            className="w-32 accent-indigo-600"
          />
        </label>

        <label className="mt-3 flex items-center justify-between text-xs">
          <span>Fill shape</span>
          <input
            type="checkbox"
            checked={shapeFill}
            onChange={e => setShapeFill(e.target.checked)}
            className="accent-indigo-600"
          />
        </label>

        {shapeFill && (
          <label className="mt-3 flex items-center justify-between text-xs">
            <span>Fill color</span>
            <input
              type="color"
              value={fillColor}
              onChange={e => setFillColor(e.target.value)}
            />
          </label>
        )}
      </div>

      <p className="mt-3 text-[11px] text-slate-400">
        Select an icon, then drag on the A4 page.
      </p>
    </div>
  );
}
