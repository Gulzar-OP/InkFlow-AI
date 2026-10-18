
import {
  createContext, useContext, useEffect,
  useReducer, useState
} from "react";

const Context = createContext(null);
const KEY = "inkflow-drawing-v2";

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(data)) {
      return { objects: data, past: [], future: [] };
    }
  } catch (err) {
    console.warn("Restore failed", err);
  }
  return { objects: [], past: [], future: [] };
}

function reducer(state, action) {
  if (action.type === "UNDO") {
    if (!state.past.length) return state;
    return {
      objects: state.past.at(-1),
      past: state.past.slice(0, -1),
      future: [state.objects, ...state.future]
    };
  }

  if (action.type === "REDO") {
    if (!state.future.length) return state;
    return {
      objects: state.future[0],
      past: [...state.past, state.objects],
      future: state.future.slice(1)
    };
  }

  let objects = state.objects;

  switch (action.type) {
    case "ADD":
      objects = [...objects, action.payload];
      break;

    case "REMOVE":
      objects = objects.filter(
        item => item.id !== action.payload
      );
      break;

    case "REPLACE":
        if (
            JSON.stringify(action.payload) ===
            JSON.stringify(state.objects)
        ) {
            return state;
        }

        objects = action.payload;
        break;

    case "CLEAR":
      objects = [];
      break;

    default:
      return state;
  }

  if (objects === state.objects) return state;

  return {
    objects,
    past: [...state.past, state.objects].slice(-50),
    future: []
  };
}

export function EditorProvider({ children }) {
  const [state, dispatch] = useReducer(
    reducer, undefined, load
  );

  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#1e293b");
  const [size, setSize] = useState(4);
  const [zoom, setZoom] = useState(1);
  const [autoShape, setAutoShape] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(
        KEY, JSON.stringify(state.objects)
      );
    } catch (err) {
      console.error("Save failed", err);
    }
  }, [state.objects]);

  const add = obj =>
    dispatch({ type: "ADD", payload: obj });

  const remove = id =>
    dispatch({ type: "REMOVE", payload: id });

  const replace = objects =>
    dispatch({ type: "REPLACE", payload: objects });

  const undo = () => dispatch({ type: "UNDO" });
  const redo = () => dispatch({ type: "REDO" });
  const clear = () => dispatch({ type: "CLEAR" });

  return (
    <Context.Provider value={{
      ...state,
      tool, setTool, color, setColor,
      size, setSize, zoom, setZoom,
      autoShape, setAutoShape,
      add, remove, replace,
      undo, redo, clear
    }}>
      {children}
    </Context.Provider>
  );
}

export function useEditor() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("EditorProvider missing");
  return ctx;
}
