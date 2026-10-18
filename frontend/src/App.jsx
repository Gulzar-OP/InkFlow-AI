
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import DashboardPage from "./pages/DashboardPage";
import EditorPage from "./pages/EditorPage";

import { ThemeProvider } from "./context/ThemeContext";
import { EditorProvider } from "./context/EditorContext";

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
          </Routes>
        </BrowserRouter>
      </EditorProvider>
    </ThemeProvider>
  );
}
