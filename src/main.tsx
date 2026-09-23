import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import { PageErrorBoundary } from "./components/PageErrorBoundary";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <PageErrorBoundary>
      <App />
    </PageErrorBoundary>
  </HelmetProvider>,
);

const shouldRegisterServiceWorker = import.meta.env.PROD
  && window.location.hostname !== "localhost";

if ("serviceWorker" in navigator && shouldRegisterServiceWorker) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("No se pudo registrar el service worker", error);
    });
  });
}
