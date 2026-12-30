import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ThemeProvider } from "./context/ThemeContext";
import { Toaster } from "sonner";
import "./styles/tailwind.css";
import "./styles/global.css";
import "./styles/app.css";

// After a deploy, a tab that was already open can ask for a file that no longer
// exists. Reload once to get the new version. The time check prevents a loop if
// the file still can't be loaded.
window.addEventListener("vite:preloadError", () => {
  const lastReload = Number(sessionStorage.getItem("monitorly.reloadedAt"));

  if (Date.now() - lastReload > 60_000) {
    sessionStorage.setItem("monitorly.reloadedAt", String(Date.now()));
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  // <React.StrictMode>
  <BrowserRouter>
    <AuthProvider>
      <ThemeProvider>
        <ToastProvider>
          <App />
          <Toaster theme="dark" richColors closeButton />
        </ToastProvider>
      </ThemeProvider>
    </AuthProvider>
  </BrowserRouter>,
  // </React.StrictMode>
);
