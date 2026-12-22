import { useState } from "react";
import navigation from "../data/navigation.json";

export const LIVE_SITE = "https://jasonmurrayjr-creator.github.io/oikoumene-atlas/";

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

export function SiteBar({ page }: { page: "atlas" | "council" | "death-date" }) {
  const [theme, set] = useState<Theme>(current);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <header className="site-bar">
      <a className="brand" href={LIVE_SITE}>
        Oikoumene <span>A Historical Atlas of the Christian World</span>
      </a>
      <nav aria-label="Site">
        <a href="./atlas.html" aria-current={page === "atlas" ? "page" : undefined}>
          The map
        </a>
        <a href="./constantinople-1351.html" aria-current={page === "council" ? "page" : undefined}>
          Councils of 1341 and 1351
        </a>
        <a href="./palamas-death-date.html" aria-current={page === "death-date" ? "page" : undefined}>
          Palamas's death
        </a>
        <details className="all-councils">
          <summary>All councils</summary>
          <div className="council-menu">
            {navigation.map((group) => (
              <section key={group.label}>
                <h2>{group.label}</h2>
                {group.links.map((link) => (
                  <a key={link.page} href={LIVE_SITE + link.page}>{link.label}</a>
                ))}
              </section>
            ))}
          </div>
        </details>
        <button type="button" onClick={() => { setTheme(next); set(next); }}>
          {next === "light" ? "Vellum" : "Midnight"}
        </button>
      </nav>
    </header>
  );
}
