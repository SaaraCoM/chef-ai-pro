import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>,
);

const shouldRegisterServiceWorker = import.meta.env.PROD
  && window.location.hostname !== "localhost"
  && !window.location.hostname.endsWith(".vercel.app");

if ("serviceWorker" in navigator && shouldRegisterServiceWorker) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("No se pudo registrar el service worker", error);
    });
  });
} else if ("serviceWorker" in navigator && window.location.hostname.endsWith(".vercel.app")) {
  navigator.serviceWorker.getRegistrations()
    .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
    .catch(() => undefined);
}
