import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "./styles.css";

// Installed on a phone, the app keeps its own files so it opens at once and
// without a signal. Only in the built app: the dev server changes too often.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* not available here (e.g. plain http on a network address): carry on without */
    });
    // Ask the phone not to clear the kept files, saved places or key when it
    // runs short of space. Browsers grant this readily to installed apps.
    void navigator.storage?.persist?.();
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
