import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import { onArrows } from "./search-keys";
import { pageFor, SearchResults } from "./SearchResults";
import { SiteBar } from "./SiteBar";

const asked = () => new URLSearchParams(location.search).get("q") ?? "";

/* All the results of one search, at an address that can be kept or sent. */
function Page() {
  const [query, setQuery] = useState(asked);
  useEffect(() => {
    const back = () => setQuery(asked());
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const change = (words: string) => {
    setQuery(words);
    try { history.replaceState(null, "", words.trim() ? pageFor(words) : "./search.html"); } catch { /* A page inside another page may not change its address. */ }
  };
  return (
    <div className="search-page" onKeyDown={onArrows}>
      <SiteBar page="search" />
      <main>
        <h1>Search the atlas</h1>
        <form role="search" onSubmit={(e) => e.preventDefault()}>
          <input type="search" aria-label="Search the whole atlas" placeholder="Bishop, city, council or canon" autoComplete="off" spellCheck={false} autoFocus value={query} onChange={(e) => change(e.target.value)} />
        </form>
        <SearchResults whole query={query} />
        <p className="proof">Two entries in different lists are shown as one man when a record says so, or when the name and the city are the same and no more than 25 years lie between. <a href="./method.html#joined">How bishops are joined</a></p>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Page /></StrictMode>);
