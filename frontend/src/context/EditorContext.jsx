
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useState,
} from "react";

const EditorContext = createContext(null);

const STORAGE_KEY = "inkflow-drawing-v1";

function loadInitialState() {
  let strokes = [];

  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    if (Array.isArray(saved)) {
      strokes = saved;
    }
  } catch (error) {
    console.warn("Could not restore notes", error);
  }

  return {
    strokes,
    past: [],
    future: [],
  };
}

function editorReducer(state, action) {
  switch (action.type) {
    case "ADD_STROKE":
      return {
        strokes: [...state.strokes, action.payload],
        past: [...state.past, state.strokes],
        future: [],
      };

    case "REMOVE_STROKE":
      if (!state.strokes.some(
        stroke => stroke.id === action.payload
      )) {
        return state;
      }

      return {
        strokes: state.strokes.filter(
          stroke => stroke.id !== action.payload
        ),
        past: [...state.past, state.strokes],
        future: [],
      };

    case "UNDO":
      if (!state.past.length) return state;

      return {
        strokes: state.past.at(-1),
        past: state.past.slice(0, -1),
        future: [state.strokes, ...state.future],
      };

    case "REDO":
      if (!state.future.length) return state;

      return {
        strokes: state.future[0],
        past: [...state.past, state.strokes],
        future: state.future.slice(1),
      };

    case "CLEAR":
      if (!state.strokes.length) return state;

      return {
        strokes: [],
        past: [...state.past, state.strokes],
        future: [],
      };

    default:
      return state;
  }
}

export function EditorProvider({ children }) {
  const [state, dispatch] = useReducer(
    editorReducer,
    undefined,
    loadInitialState
  );

  const [activeTool, setActiveTool] = useState("pen");
  const [color, setColor] = useState("#1e293b");
  const [penSize, setPenSize] = useState(4);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(state.strokes)
      );
    } catch (error) {
      console.error("Auto-save failed", error);
    }
  }, [state.strokes]);

  const addStroke = stroke =>
    dispatch({ type: "ADD_STROKE", payload: stroke });

  const removeStroke = id =>
    dispatch({ type: "REMOVE_STROKE", payload: id });

  const undo = () => dispatch({ type: "UNDO" });
  const redo = () => dispatch({ type: "REDO" });
  const clear = () => dispatch({ type: "CLEAR" });

  return (
    <EditorContext.Provider
      value={{
        ...state,
        activeTool,
        setActiveTool,
        color,
        setColor,
        penSize,
        setPenSize,
        addStroke,
        removeStroke,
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
      "useEditor requires EditorProvider"
    );
  }

  return context;
}
