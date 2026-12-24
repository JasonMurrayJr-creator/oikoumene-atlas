import { useEffect, useState } from "react";
import { theme } from "./ground";

/* The colours in use now, dark or light. */
export function useTheme() {
  const [now, set] = useState<"dark" | "light">(theme);
  useEffect(() => {
    const change = () => set(theme());
    addEventListener("themechange", change);
    return () => removeEventListener("themechange", change);
  }, []);
  return now;
}
