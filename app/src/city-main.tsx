import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import "./city-page.css";
import { CityPage, type City } from "./city-page";

/* Every city page starts here. The page names its city on the html element. */
const files = import.meta.glob("../data/site/cities/*.json", { import: "default" });
const city = (await files[`../data/site/cities/${document.documentElement.dataset.city}.json`]!()) as City;
createRoot(document.getElementById("root")!).render(<StrictMode><CityPage city={city} /></StrictMode>);
