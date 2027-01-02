import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { onArrows } from "./search-keys";
import "./search.css";

/* The search of the whole site, from the bar on every page. What it searches is loaded when it is first opened. */
const SearchResults = lazy(() => import("./SearchResults"));

/* Any part of a page can open it, with words already in the field. */
export const openSearch = (query = "") => dispatchEvent(new CustomEvent("site-search", { detail: query }));

/* The last line under the search of one map: the same words, in the whole atlas. */
export const Wider = ({ query, onOpen }: { query: string; onOpen: () => void }) => (
  <li className="wider"><a href={`./search.html?q=${encodeURIComponent(query.trim())}`} onClick={(e) => { e.preventDefault(); openSearch(query.trim()); onOpen(); }}>Search the whole atlas</a></li>
);

const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest("input, textarea, select, [contenteditable]");

export function SiteSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const show = (words: string) => {
      if (words) setQuery(words);
      setOpen(true);
      if (!box.current!.open) box.current!.showModal();
      field.current!.focus();
      field.current!.select();
    };
    const asked = (e: Event) => show((e as CustomEvent<string>).detail);
    const keys = (e: KeyboardEvent) => {
      if ((e.key === "/" && !typing(e) && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey)) { e.preventDefault(); show(""); }
    };
    addEventListener("site-search", asked);
    addEventListener("keydown", keys);
    return () => { removeEventListener("site-search", asked); removeEventListener("keydown", keys); };
  }, []);

  const close = () => box.current!.close();
  return (
    <>
      <button type="button" className="open-search" aria-haspopup="dialog" aria-label="Search the whole atlas" title="Search the whole atlas (press /)" onClick={() => openSearch()}>
        <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true"><circle cx="6.2" cy="6.2" r="4.7" /><path d="M9.8 9.8L14 14" /></svg><span>Search</span>
      </button>
      <dialog ref={box} className="site-search" aria-label="Search the whole atlas" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === box.current) close(); }} onKeyDown={onArrows}>
        <form action="./search.html" role="search">
          <input ref={field} name="q" type="search" aria-label="Search the whole atlas" placeholder="Bishop, city, council or canon" autoComplete="off" spellCheck={false} value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="button" onClick={close}>Close</button>
        </form>
        {open && <Suspense fallback={<p className="nothing">Loading the lists…</p>}><SearchResults query={query} onLeave={close} /></Suspense>}
      </dialog>
    </>
  );
}
