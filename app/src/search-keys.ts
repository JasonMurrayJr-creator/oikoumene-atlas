import type { KeyboardEvent } from "react";

/* The arrow keys go from the field to the results and through them. */
export function onArrows(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const stops = [...e.currentTarget.querySelectorAll<HTMLElement>("input[type=search], a.result")];
  const at = stops.indexOf(document.activeElement as HTMLElement);
  const next = stops[at + (e.key === "ArrowDown" ? 1 : -1)];
  if (at < 0 || !next) return;
  e.preventDefault();
  next.focus();
}
