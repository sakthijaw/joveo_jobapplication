import App from "@/App";
import "@/styles/tokens.css";
import "@/styles/globals.css";
import "@/styles/silk.css";
import "@/styles/product.css";
import "@/styles/responsive.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
