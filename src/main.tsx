import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { inject } from "@vercel/analytics";
import App from "./App.tsx";
import "./index.css";

inject();

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("No se pudo registrar el service worker", error);
    });
  });
}
