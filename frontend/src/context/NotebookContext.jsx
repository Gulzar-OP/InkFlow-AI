
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";

import {
  loadWorkspace,
  saveWorkspace,
  getLegacyDrawing,
} from "../db/notebookDB";

const NotebookContext = createContext(null);

const uid = () => crypto.randomUUID();

const now = () => new Date().toISOString();

function createPage({
  title = "Untitled Page",
  template = "blank",
  objects = [],
} = {}) {
  return {
    id: uid(),
    title,
    template,
    objects,
    createdAt: now(),
    updatedAt: now(),
  };
}

function createNotebook(title = "Untitled Notebook") {
  const page = createPage({
    title: "Page 1",
  });

  return {
    id: uid(),
    title,
    createdAt: now(),
    updatedAt: now(),
    pages: [page],
  };
}

function initialWorkspace() {
  const oldObjects = getLegacyDrawing();

  const notebook = createNotebook(
    oldObjects.length ? "Recovered Notes" : "My First Notebook"
  );

  if (oldObjects.length) {
    notebook.pages[0].objects = oldObjects;
  }

  return {
    notebooks: [notebook],
  };
}

function reducer(state, action) {
  switch (action.type) {
    case "LOAD":
      return action.payload;

    case "CREATE_NOTEBOOK":
      return {
        ...state,
        notebooks: [
          ...state.notebooks,
          action.payload,
        ],
      };

    case "RENAME_NOTEBOOK":
      return {
        ...state,
        notebooks: state.notebooks.map(nb =>
          nb.id === action.id
            ? {
                ...nb,
                title: action.title,
                updatedAt: now(),
              }
            : nb
        ),
      };

    case "DELETE_NOTEBOOK":
      return {
        ...state,
        notebooks: state.notebooks.filter(
          nb => nb.id !== action.id
        ),
      };

    case "ADD_PAGE":
      return {
        ...state,
        notebooks: state.notebooks.map(nb =>
          nb.id === action.notebookId
            ? {
                ...nb,
                updatedAt: now(),
                pages: [...nb.pages, action.page],
              }
            : nb
        ),
      };

    case "DELETE_PAGE":
      return {
        ...state,
        notebooks: state.notebooks.map(nb => {
          if (nb.id !== action.notebookId) return nb;

          if (nb.pages.length <= 1) return nb;

          return {
            ...nb,
            updatedAt: now(),
            pages: nb.pages.filter(
              p => p.id !== action.pageId
            ),
          };
        }),
      };

    case "DUPLICATE_PAGE":
      return {
        ...state,
        notebooks: state.notebooks.map(nb => {
          if (nb.id !== action.notebookId) return nb;

          const index = nb.pages.findIndex(
            p => p.id === action.pageId
          );

          if (index === -1) return nb;

          const original = nb.pages[index];

          const copy = {
            ...structuredClone(original),
            id: uid(),
            title: `${original.title} Copy`,
            createdAt: now(),
            updatedAt: now(),
          };

          const pages = [...nb.pages];
          pages.splice(index + 1, 0, copy);

          return {
            ...nb,
            pages,
            updatedAt: now(),
          };
        }),
      };

    case "MOVE_PAGE":
      return {
        ...state,
        notebooks: state.notebooks.map(nb => {
          if (nb.id !== action.notebookId) return nb;

          const pages = [...nb.pages];

          const index = pages.findIndex(
            p => p.id === action.pageId
          );

          const target = index + action.direction;

          if (
            index < 0 ||
            target < 0 ||
            target >= pages.length
          ) {
            return nb;
          }

          [pages[index], pages[target]] =
            [pages[target], pages[index]];

          return {
            ...nb,
            pages,
            updatedAt: now(),
          };
        }),
      };

    case "UPDATE_PAGE":
      return {
        ...state,
        notebooks: state.notebooks.map(nb => {
          if (nb.id !== action.notebookId) return nb;

          return {
            ...nb,
            updatedAt: now(),
            pages: nb.pages.map(page =>
              page.id === action.pageId
                ? {
                    ...page,
                    ...action.changes,
                    updatedAt: now(),
                  }
                : page
            ),
          };
        }),
      };

    default:
      return state;
  }
}

export function NotebookProvider({ children }) {
  const [workspace, dispatch] = useReducer(
    reducer,
    { notebooks: [] }
  );

  const [ready, setReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState("loading");

  const saveQueueRef = useRef(Promise.resolve());
  const hydratedRef = useRef(false);
  const firstSaveRef = useRef(true);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const saved = await loadWorkspace();

        if (cancelled) return;

        dispatch({
          type: "LOAD",
          payload: saved || initialWorkspace(),
        });

        hydratedRef.current = true;
        setReady(true);
      } catch (error) {
        console.error("IndexedDB load failed:", error);
        if (!cancelled) {
          setSaveStatus("error");
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || !hydratedRef.current) return;

    // Skip the initial empty state.
    if (firstSaveRef.current) {
      firstSaveRef.current = false;
    }

    const snapshot = structuredClone(workspace);

    setSaveStatus("saving");

    saveQueueRef.current = saveQueueRef.current
      .catch(() => {})
      .then(() => saveWorkspace(snapshot))
      .then(() => {
        setSaveStatus("saved");
      })
      .catch(error => {
        console.error("IndexedDB save failed:", error);
        setSaveStatus("error");
      });
  }, [workspace, ready]);

  function createNewNotebook(title) {
    const notebook = createNotebook(title);

    dispatch({
      type: "CREATE_NOTEBOOK",
      payload: notebook,
    });

    return notebook;
  }

  function renameNotebook(id, title) {
    dispatch({
      type: "RENAME_NOTEBOOK",
      id,
      title,
    });
  }

  function deleteNotebook(id) {
    dispatch({
      type: "DELETE_NOTEBOOK",
      id,
    });
  }

  function addPage(notebookId, template = "blank") {
    const notebook = workspace.notebooks.find(
      nb => nb.id === notebookId
    );

    if (!notebook) return null;

    const page = createPage({
      title: `Page ${notebook.pages.length + 1}`,
      template,
    });

    dispatch({
      type: "ADD_PAGE",
      notebookId,
      page,
    });

    return page;
  }

  function deletePage(notebookId, pageId) {
    dispatch({
      type: "DELETE_PAGE",
      notebookId,
      pageId,
    });
  }

  function duplicatePage(notebookId, pageId) {
    dispatch({
      type: "DUPLICATE_PAGE",
      notebookId,
      pageId,
    });
  }

  function movePage(notebookId, pageId, direction) {
    dispatch({
      type: "MOVE_PAGE",
      notebookId,
      pageId,
      direction,
    });
  }

  function updatePage(notebookId, pageId, changes) {
    dispatch({
      type: "UPDATE_PAGE",
      notebookId,
      pageId,
      changes,
    });
  }

  function getNotebook(id) {
    return workspace.notebooks.find(
      nb => nb.id === id
    );
  }

  return (
    <NotebookContext.Provider
      value={{
        notebooks: workspace.notebooks,
        ready,
        saveStatus,
        createNewNotebook,
        renameNotebook,
        deleteNotebook,
        addPage,
        deletePage,
        duplicatePage,
        movePage,
        updatePage,
        getNotebook,
      }}
    >
      {children}
    </NotebookContext.Provider>
  );
}

export function useNotebooks() {
  const context = useContext(NotebookContext);

  if (!context) {
    throw new Error(
      "useNotebooks requires NotebookProvider"
    );
  }

  return context;
}
