/**
 * Minimal class-based theme provider (no dependency, no flash).
 *
 * The `<html>` element ships with `class="dark"` from the server, and a tiny
 * inline script in the root shell re-applies the stored preference before
 * paint — so there is no theme flash and no hydration mismatch (we only read
 * localStorage inside an effect).
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";
const STORAGE_KEY = "vitalis-theme";

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({
  theme: "dark",
  toggle: () => {},
});

/** Runs before paint in the document head; keeps the toggle flash-free. */
export const themeBootstrapScript = `try{var t=localStorage.getItem("${STORAGE_KEY}")||"dark";document.documentElement.classList.toggle("dark",t!=="light");}catch(e){}`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const stored = (localStorage.getItem(STORAGE_KEY) as Theme | null) ?? "dark";
    setTheme(stored);
    document.documentElement.classList.toggle("dark", stored !== "light");
  }, []);

  const toggle = () => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  };

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
