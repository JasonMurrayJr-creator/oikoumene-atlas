import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import cities from "../data/site/cities.json";
import "./fonts";
import "./look.css";
import "./city-page.css";
import { CitiesPage } from "./cities-page";

createRoot(document.getElementById("root")!).render(<StrictMode><CitiesPage cities={cities} /></StrictMode>);
