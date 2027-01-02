import { useState } from "react";
import navigation from "../data/navigation.json";
import name from "./brand/halo-name.svg?raw";
import { pageOf } from "./site";
import { SiteSearch } from "./SiteSearch";

type Theme = "dark" | "light";
const current = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

/* The map redraws itself when it hears this event. */
export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Private browsing: the choice lasts until the page is closed.
  }
  window.dispatchEvent(new Event("themechange"));
}

/* The same bar on every page. */
export function SiteBar({ page }: { page?: "home" | "atlas" | "patriarchates" | "councils" | "cities" | "method" | "search" }) {
  const [theme, set] = useState<Theme>(current);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <header className="site-bar">
      <a className="brand" href="./index.html" aria-current={page === "home" ? "page" : undefined}>
        <i role="img" aria-label="Oikoumene" dangerouslySetInnerHTML={{ __html: name }} /> <span>A Historical Atlas of the Christian World</span>
      </a>
      <nav aria-label="Site">
        <a href="./atlas.html" aria-current={page === "atlas" ? "page" : undefined}>The map</a>
        <a href="./patriarchates.html" aria-current={page === "patriarchates" ? "page" : undefined}>Patriarchates</a>
        <details className="all-councils" onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.open = false; }}>
          <summary aria-current={page === "councils" ? "true" : undefined}>Councils</summary>
          <div className="council-menu">
            {navigation.map((group) => (
              <section key={group.label}>
                <h2>{group.label}</h2>
                {group.links.map((link) => {
                  const id = link.page.replace(".html", "");
                  return <a key={id} href={pageOf(id)}>{link.label}</a>;
                })}
              </section>
            ))}
          </div>
        </details>
        <a href="./cities.html" aria-current={page === "cities" ? "page" : undefined}>Cities</a>
        <a href="./method.html" aria-current={page === "method" ? "page" : undefined}>Method</a>
        {page !== "search" && <SiteSearch />}
        <button type="button" onClick={() => { setTheme(next); set(next); }}>
          {next === "light" ? "Vellum" : "Midnight"}
        </button>
      </nav>
    </header>
  );
}
