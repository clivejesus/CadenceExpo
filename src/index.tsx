import "./instrument";
import "./index.css";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { initializeAnalytics } from "./lib/analytics";
import { initPWA } from "./pwa";

initializeAnalytics();
initPWA();

const rootEl = document.getElementById("root");
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(<App />);
}