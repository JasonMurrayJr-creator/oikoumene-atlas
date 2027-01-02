import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import "./atlas.css";
import "./council-page.css";
import "./spread-page.css";
import { SpreadPage } from "./spread-page";

createRoot(document.getElementById("root")!).render(<StrictMode><SpreadPage /></StrictMode>);
