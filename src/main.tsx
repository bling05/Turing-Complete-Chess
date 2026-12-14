import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { startTracking } from "./track";
import "./index.css";

startTracking();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
