import "./styles/original.css";
import "./components/editor/editor-panel";
import "./components/sidebar/sidebar-panel";
import "./components/layout/panel-resizer";
import "./app/documio-app";
import { initializeDocumio } from "./app/documio-controller";

const start = (): void => {
  const app = document.querySelector("documio-app");
  if (!app) throw new Error("Elemento <documio-app> non trovato.");

  // I componenti sono Light DOM: attendiamo che tutti i connectedCallback
  // abbiano creato gli elementi con gli ID usati dal controller originale.
  requestAnimationFrame(() => initializeDocumio());
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
