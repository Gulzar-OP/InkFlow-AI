
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";

const EditorContext = createContext(null);

function createState(objects = []) {
  return {
    objects,
    past: [],
    future: [],
  };
}

function withHistory(state, objects) {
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
      return withHistory(state, [
        ...state.objects,
        action.payload,
      ]);

    case "ADD_BACKGROUND":
      return withHistory(state, [
        action.payload,
        ...state.objects,
      ]);

    case "UPDATE": {
      const index = state.objects.findIndex(
        obj => obj.id === action.payload.id
      );

      if (index === -1) return state;

      const current = state.objects[index];

      if (
        JSON.stringify(current) ===
        JSON.stringify(action.payload)
      ) return state;

      return withHistory(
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

      return withHistory(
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

      return withHistory(state, action.payload);

    case "CLEAR":
      if (!state.objects.length) return state;
      return withHistory(state, []);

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
        past: [...state.past, state.objects],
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
  const [color, setColor] = useState("#1e293b");
  const [size, setSize] = useState(4);
  const [zoom, setZoom] = useState(1);
  const [autoShape, setAutoShape] = useState(true);
  const [selectedImageId, setSelectedImageId] =
    useState(null);

  // Avoid calling save during initial page mount.
  const firstRender = useRef(true);
  const onChangeRef = useRef(onObjectsChange);

  onChangeRef.current = onObjectsChange;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    onChangeRef.current?.(state.objects);
  }, [state.objects]);

  function add(obj) {
    dispatch({
      type: "ADD",
      payload: obj,
    });
  }

  function addBackground(obj) {
    dispatch({
      type: "ADD_BACKGROUND",
      payload: obj,
    });
  }

  function updateObject(obj) {
    dispatch({
      type: "UPDATE",
      payload: obj,
    });
  }

  function deleteObject(id) {
    dispatch({
      type: "DELETE",
      payload: id,
    });

    setSelectedImageId(current =>
      current === id ? null : current
    );
  }

  function duplicateObject(obj) {
    const clone = structuredClone(obj);

    clone.id = crypto.randomUUID();
    clone.x = (clone.x || 0) + 25;
    clone.y = (clone.y || 0) + 25;

    add(clone);
    setSelectedImageId(clone.id);
  }

  function replace(objects) {
    dispatch({
      type: "REPLACE",
      payload: objects,
    });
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
        color,
        setColor,
        size,
        setSize,
        zoom,
        setZoom,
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
      "useEditor requires EditorProvider"
    );
  }

  return context;
}
