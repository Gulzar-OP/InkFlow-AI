
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { ThemeProvider } from "./context/ThemeContext";
import { EditorProvider } from "./context/EditorContext";

import LandingPage from "./pages/LandingPage";
import DashboardPage from "./pages/DashboardPage";
import EditorPage from "./pages/EditorPage";

export default function App() {
  return (
    <ThemeProvider>
      <EditorProvider>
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
              path="/editor"
              element={<EditorPage />}
            />

            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />
          </Routes>
        </BrowserRouter>
      </EditorProvider>
    </ThemeProvider>
  );
}
