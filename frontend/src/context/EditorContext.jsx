
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";

const EditorContext = createContext(null);

export const PEN_PRESETS = {
  ballpoint: { label: "Ballpoint", size: 3 },
  fountain: { label: "Fountain", size: 5 },
  brush: { label: "Brush", size: 9 },
  pencil: { label: "Pencil", size: 3 },
  marker: { label: "Marker", size: 12 },
  highlighter: { label: "Highlighter", size: 22 },
};

export const STICKERS = [
  "⭐", "✨", "🔥", "💡", "✅", "❌",
  "📌", "📝", "📚", "🎯", "💻", "🧠",
  "❤️", "⚠️", "❗", "❓", "🚀", "🏆",
  "🔖", "📎", "🔍", "📊", "🌟", "🎨",
  "👍", "💯", "📐", "⏰", "🧪", "🔔",
];

function initialState(objects = []) {
  return { objects, past: [], future: [] };
}

function commit(state, objects) {
  if (objects === state.objects) return state;

  return {
    objects,
    past: [...state.past, state.objects].slice(-50),
    future: [],
  };
}

function reducer(state, action) {
  switch (action.type) {
    case "ADD":
      return commit(state, [...state.objects, action.object]);

    case "ADD_BACKGROUND":
      return commit(state, [
        action.object,
        ...state.objects,
      ]);

    case "UPDATE": {
      const old = state.objects.find(
        obj => obj.id === action.object.id
      );

      if (!old) return state;

      if (
        JSON.stringify(old) ===
        JSON.stringify(action.object)
      ) return state;

      return commit(
        state,
        state.objects.map(obj =>
          obj.id === action.object.id
            ? action.object
            : obj
        )
      );
    }

    case "DELETE":
      if (!state.objects.some(
        obj => obj.id === action.id
      )) return state;

      return commit(
        state,
        state.objects.filter(obj => obj.id !== action.id)
      );

    case "REPLACE":
      if (
        JSON.stringify(state.objects) ===
        JSON.stringify(action.objects)
      ) return state;

      return commit(state, action.objects);

    case "CLEAR":
      return state.objects.length
        ? commit(state, [])
        : state;

    case "UNDO":
      if (!state.past.length) return state;

      return {
        objects: state.past.at(-1),
        past: state.past.slice(0, -1),
        future: [state.objects, ...state.future],
      };

    case "REDO":
      if (!state.future.length) return state;

      return {
        objects: state.future[0],
        past: [...state.past, state.objects].slice(-50),
        future: state.future.slice(1),
      };

    default:
      return state;
  }
}

function getBounds(obj) {
  if (obj.type === "circle") {
    return {
      x: obj.x - obj.radius,
      y: obj.y - obj.radius,
      width: obj.radius * 2,
      height: obj.radius * 2,
    };
  }

  if (obj.type === "image") {
    return {
      x: obj.x - obj.width / 2,
      y: obj.y - obj.height / 2,
      width: obj.width,
      height: obj.height,
    };
  }

  if (
    ["text", "sticker"].includes(obj.type)
  ) {
    return {
      x: obj.x,
      y: obj.y,
      width: obj.width || 200,
      height: (obj.fontSize || 28) *
        (obj.type === "text" ? 2 : 1.5),
    };
  }

  if (obj.type === "ruler") {
    return {
      x: Math.min(obj.x1, obj.x2),
      y: Math.min(obj.y1, obj.y2),
      width: Math.abs(obj.x2 - obj.x1),
      height: Math.abs(obj.y2 - obj.y1),
    };
  }

  const points = obj.points || [];

  if (!points.length) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }

  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);

  const x = Math.min(...xs);
  const y = Math.min(...ys);

  return {
    x,
    y,
    width: Math.max(1, Math.max(...xs) - x),
    height: Math.max(1, Math.max(...ys) - y),
  };
}

function scaleObject(obj, cx, cy, factor) {
  const xform = (x, y) => [
    cx + (x - cx) * factor,
    cy + (y - cy) * factor,
  ];

  if (obj.type === "circle") {
    const [x, y] = xform(obj.x, obj.y);

    return {
      ...obj,
      x, y,
      radius: obj.radius * factor,
      size: Math.max(0.5, (obj.size || 3) * factor),
    };
  }

  if (obj.type === "image") {
    const [x, y] = xform(obj.x, obj.y);

    return {
      ...obj,
      x, y,
      width: obj.width * factor,
      height: obj.height * factor,
    };
  }

  if (obj.type === "text" || obj.type === "sticker") {
    const [x, y] = xform(obj.x, obj.y);

    return {
      ...obj,
      x, y,
      width: (obj.width || 200) * factor,
      fontSize: Math.max(6, (obj.fontSize || 28) * factor),
    };
  }

  if (obj.type === "ruler") {
    const [x1, y1] = xform(obj.x1, obj.y1);
    const [x2, y2] = xform(obj.x2, obj.y2);

    return { ...obj, x1, y1, x2, y2 };
  }

  return {
    ...obj,
    size: Math.max(0.5, (obj.size || 3) * factor),
    points: (obj.points || []).map(p => {
      const [x, y] = xform(p[0], p[1]);
      return [x, y, p[2] ?? 0.5];
    }),
  };
}

export function EditorProvider({
  children,
  initialObjects = [],
  onObjectsChange,
}) {
  const [state, dispatch] = useReducer(
    reducer,
    initialObjects,
    initialState
  );

  const [tool, setTool] = useState("pen");
  const [penType, setPenTypeState] = useState("ballpoint");
  const [color, setColor] = useState("#1e293b");
  const [size, setSize] = useState(3);
  const [zoom, setZoom] = useState(1);

  const [shapeType, setShapeType] = useState("rectangle");
  const [shapeFill, setShapeFill] = useState(false);
  const [fillColor, setFillColor] = useState("#dbeafe");
  const [autoShape, setAutoShape] = useState(true);

  const [fontSize, setFontSize] = useState(26);
  const [fontFamily, setFontFamily] = useState("Arial");
  const [textBold, setTextBold] = useState(false);
  const [sticker, setSticker] = useState("⭐");

  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedImageId, setSelectedImageId] = useState(null);

  const firstRender = useRef(true);
  const callbackRef = useRef(onObjectsChange);

  callbackRef.current = onObjectsChange;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    callbackRef.current?.(state.objects);
  }, [state.objects]);

  function setPenType(type) {
    const preset = PEN_PRESETS[type];
    if (!preset) return;

    setPenTypeState(type);
    setSize(preset.size);

    setTool(type === "highlighter" ? "highlighter" : "pen");
  }

  function add(obj) {
    dispatch({ type: "ADD", object: obj });
  }

  function addBackground(obj) {
    dispatch({ type: "ADD_BACKGROUND", object: obj });
  }

  function updateObject(obj) {
    dispatch({ type: "UPDATE", object: obj });
  }

  function deleteObject(id) {
    dispatch({ type: "DELETE", id });
    setSelectedIds(ids => ids.filter(value => value !== id));
    setSelectedImageId(value => value === id ? null : value);
  }

  function duplicateObject(obj) {
    const copy = structuredClone(obj);
    copy.id = crypto.randomUUID();

    if (copy.points) {
      copy.points = copy.points.map(p => [
        p[0] + 25,
        p[1] + 25,
        p[2] ?? 0.5,
      ]);
    } else if (copy.type === "ruler") {
      copy.x1 += 25;
      copy.x2 += 25;
      copy.y1 += 25;
      copy.y2 += 25;
    } else {
      copy.x = (copy.x || 0) + 25;
      copy.y = (copy.y || 0) + 25;
    }

    add(copy);

    if (copy.type === "image") {
      setSelectedImageId(copy.id);
    }
  }

  function replace(objects) {
    dispatch({ type: "REPLACE", objects });
  }

  function scaleSelected(factor) {
    const ids = new Set(selectedIds);

    const chosen = state.objects.filter(
      obj => ids.has(obj.id) && !obj.locked
    );

    if (!chosen.length) return;

    const bounds = chosen.map(getBounds);

    const left = Math.min(...bounds.map(b => b.x));
    const top = Math.min(...bounds.map(b => b.y));
    const right = Math.max(
      ...bounds.map(b => b.x + b.width)
    );
    const bottom = Math.max(
      ...bounds.map(b => b.y + b.height)
    );

    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;

    replace(
      state.objects.map(obj =>
        ids.has(obj.id) && !obj.locked
          ? scaleObject(obj, cx, cy, factor)
          : obj
      )
    );
  }

  function deleteSelected() {
    if (!selectedIds.length) return;

    const ids = new Set(selectedIds);

    replace(
      state.objects.filter(obj =>
        !ids.has(obj.id) || obj.locked
      )
    );

    setSelectedIds([]);
  }

  function undo() {
    dispatch({ type: "UNDO" });
    setSelectedIds([]);
    setSelectedImageId(null);
  }

  function redo() {
    dispatch({ type: "REDO" });
    setSelectedIds([]);
    setSelectedImageId(null);
  }

  function clear() {
    dispatch({ type: "CLEAR" });
    setSelectedIds([]);
    setSelectedImageId(null);
  }

  return (
    <EditorContext.Provider value={{
      ...state,

      tool, setTool,
      penType, setPenType,
      color, setColor,
      size, setSize,
      zoom, setZoom,

      shapeType, setShapeType,
      shapeFill, setShapeFill,
      fillColor, setFillColor,
      autoShape, setAutoShape,

      fontSize, setFontSize,
      fontFamily, setFontFamily,
      textBold, setTextBold,
      sticker, setSticker,

      selectedIds, setSelectedIds,
      selectedImageId, setSelectedImageId,

      add,
      addBackground,
      updateObject,
      deleteObject,
      duplicateObject,
      replace,
      scaleSelected,
      deleteSelected,
      undo,
      redo,
      clear,
    }}>
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);

  if (!context) {
    throw new Error("EditorProvider is missing");
  }

  return context;
}
