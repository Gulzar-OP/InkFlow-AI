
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
  ballpoint: {
    label: "Ballpoint",
    size: 3,
    thinning: 0.15,
    smoothing: 0.65,
    streamline: 0.6,
    opacity: 1,
  },
  fountain: {
    label: "Fountain",
    size: 5,
    thinning: 0.8,
    smoothing: 0.6,
    streamline: 0.45,
    opacity: 1,
  },
  brush: {
    label: "Brush",
    size: 9,
    thinning: 0.9,
    smoothing: 0.7,
    streamline: 0.6,
    opacity: 1,
  },
  pencil: {
    label: "Pencil",
    size: 3,
    thinning: 0.25,
    smoothing: 0.35,
    streamline: 0.4,
    opacity: 0.65,
  },
  marker: {
    label: "Marker",
    size: 12,
    thinning: 0.05,
    smoothing: 0.6,
    streamline: 0.6,
    opacity: 0.85,
  },
  highlighter: {
    label: "Highlighter",
    size: 22,
    thinning: 0,
    smoothing: 0.6,
    streamline: 0.55,
    opacity: 0.3,
  },
};

function createState(objects = []) {
  return {
    objects,
    past: [],
    future: [],
  };
}

function saveHistory(state, objects) {
  if (objects === state.objects) return state;

  return {
    objects,
    past: [
      ...state.past,
      state.objects,
    ].slice(-50),
    future: [],
  };
}

function reducer(state, action) {
  switch (action.type) {
    case "ADD":
      return saveHistory(state, [
        ...state.objects,
        action.payload,
      ]);

    case "ADD_BACKGROUND":
      return saveHistory(state, [
        action.payload,
        ...state.objects,
      ]);

    case "UPDATE": {
      const existing = state.objects.find(
        obj => obj.id === action.payload.id
      );

      if (!existing) return state;

      if (
        JSON.stringify(existing) ===
        JSON.stringify(action.payload)
      ) return state;

      return saveHistory(
        state,
        state.objects.map(obj =>
          obj.id === action.payload.id
            ? action.payload
            : obj
        )
      );
    }

    case "DELETE": {
      if (!state.objects.some(
        obj => obj.id === action.payload
      )) return state;

      return saveHistory(
        state,
        state.objects.filter(
          obj => obj.id !== action.payload
        )
      );
    }

    case "REPLACE":
      if (
        JSON.stringify(state.objects) ===
        JSON.stringify(action.payload)
      ) return state;

      return saveHistory(state, action.payload);

    case "CLEAR":
      if (!state.objects.length) return state;
      return saveHistory(state, []);

    case "UNDO":
      if (!state.past.length) return state;

      return {
        objects: state.past.at(-1),
        past: state.past.slice(0, -1),
        future: [
          state.objects,
          ...state.future,
        ],
      };

    case "REDO":
      if (!state.future.length) return state;

      return {
        objects: state.future[0],
        past: [
          ...state.past,
          state.objects,
        ].slice(-50),
        future: state.future.slice(1),
      };

    default:
      return state;
  }
}

export function EditorProvider({
  children,
  initialObjects = [],
  onObjectsChange,
}) {
  const [state, dispatch] = useReducer(
    reducer,
    initialObjects,
    createState
  );

  const [tool, setTool] = useState("pen");
  const [penType, setPenType] = useState("ballpoint");
  const [color, setColor] = useState("#1e293b");
  const [size, setSize] = useState(3);
  const [zoom, setZoom] = useState(1);

  const [shapeType, setShapeType] = useState("rectangle");
  const [fillColor, setFillColor] = useState("#dbeafe");
  const [shapeFill, setShapeFill] = useState(false);
  const [autoShape, setAutoShape] = useState(true);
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

  function changePenType(nextType) {
    if (!PEN_PRESETS[nextType]) return;

    setPenType(nextType);
    setSize(PEN_PRESETS[nextType].size);
    setTool("pen");
  }

  function add(obj) {
    dispatch({ type: "ADD", payload: obj });
  }

  function addBackground(obj) {
    dispatch({
      type: "ADD_BACKGROUND",
      payload: obj,
    });
  }

  function updateObject(obj) {
    dispatch({ type: "UPDATE", payload: obj });
  }

  function deleteObject(id) {
    dispatch({ type: "DELETE", payload: id });

    setSelectedImageId(current =>
      current === id ? null : current
    );
  }

  function duplicateObject(obj) {
    const copy = structuredClone(obj);

    copy.id = crypto.randomUUID();

    if (Array.isArray(copy.points)) {
      copy.points = copy.points.map(p => [
        p[0] + 25,
        p[1] + 25,
        p[2] ?? 0.5,
      ]);
    } else {
      copy.x = (copy.x ?? 0) + 25;
      copy.y = (copy.y ?? 0) + 25;
    }

    add(copy);

    if (copy.type === "image") {
      setSelectedImageId(copy.id);
    }
  }

  function replace(objects) {
    dispatch({ type: "REPLACE", payload: objects });
  }

  function undo() {
    dispatch({ type: "UNDO" });
    setSelectedImageId(null);
  }

  function redo() {
    dispatch({ type: "REDO" });
    setSelectedImageId(null);
  }

  function clear() {
    dispatch({ type: "CLEAR" });
    setSelectedImageId(null);
  }

  return (
    <EditorContext.Provider
      value={{
        ...state,
        tool,
        setTool,
        penType,
        setPenType: changePenType,
        color,
        setColor,
        size,
        setSize,
        zoom,
        setZoom,
        shapeType,
        setShapeType,
        fillColor,
        setFillColor,
        shapeFill,
        setShapeFill,
        autoShape,
        setAutoShape,
        selectedImageId,
        setSelectedImageId,
        add,
        addBackground,
        updateObject,
        deleteObject,
        duplicateObject,
        replace,
        undo,
        redo,
        clear,
      }}
    >
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);

  if (!context) {
    throw new Error(
      "useEditor must be used within EditorProvider"
    );
  }

  return context;
}
