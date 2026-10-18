
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { ThemeProvider } from "./context/ThemeContext";
import { NotebookProvider } from "./context/NotebookContext";

import LandingPage from "./pages/LandingPage";
import DashboardPage from "./pages/DashboardPage";
import EditorPage from "./pages/EditorPage";

export default function App() {
  return (
    <ThemeProvider>
      <NotebookProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/"
              element={<LandingPage />}
            />

            <Route
              path="/dashboard"
              element={<DashboardPage />}
            />

            <Route
              path="/editor/:notebookId/:pageId"
              element={<EditorPage />}
            />

            <Route
              path="/editor"
              element={
                <Navigate to="/dashboard" replace />
              }
            />

            <Route
              path="*"
              element={
                <Navigate to="/" replace />
              }
            />
          </Routes>
        </BrowserRouter>
      </NotebookProvider>
    </ThemeProvider>
  );
}
