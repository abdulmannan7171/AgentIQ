/**
 * ThemeProvider — global light/dark theme management.
 *
 * Strategy:
 *  - Resolved theme is either "light" or "dark".
 *  - User preference is "light" | "dark" | "system" (stored in localStorage).
 *  - "system" means follow prefers-color-scheme (the default on first visit).
 *  - Applies the .dark class to <html> so Tailwind's `dark:` variants fire.
 *  - The index.html inline script prevents FOUC on initial page load.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ResolvedTheme = "light" | "dark";
export type ThemePreference = "light" | "dark" | "system";

interface ThemeContextValue {
  /** Resolved theme — always "light" or "dark". */
  theme: ResolvedTheme;
  /** Raw stored preference, may be "system". */
  preference: ThemePreference;
  /** Cycle through light → dark → system. */
  toggleTheme: () => void;
  /** Set an explicit preference. */
  setTheme: (pref: ThemePreference) => void;
}

// ── Context ───────────────────────────────────────────────────────────────────

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "agentiq-theme";

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredPreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    /* localStorage blocked */
  }
  return "system";
}

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === "system") return getSystemTheme();
  return pref;
}

function applyThemeToDom(resolved: ResolvedTheme) {
  const root = document.documentElement;
  if (resolved === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

// ── Provider ──────────────────────────────────────────────────────────────────

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readStoredPreference(),
  );
  const [theme, setThemeState] = useState<ResolvedTheme>(() =>
    resolveTheme(readStoredPreference()),
  );

  // Persist preference + update resolved theme + apply to DOM
  const applyPreference = useCallback((pref: ThemePreference) => {
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch { /* blocked */ }
    const resolved = resolveTheme(pref);
    setPreferenceState(pref);
    setThemeState(resolved);
    applyThemeToDom(resolved);
  }, []);

  // Listen for system preference changes (only when preference === "system")
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    function handleChange() {
      // Re-read preference; only react if still "system"
      const current = readStoredPreference();
      if (current === "system") {
        const resolved = resolveTheme("system");
        setThemeState(resolved);
        applyThemeToDom(resolved);
      }
    }
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  // Ensure DOM is in sync on mount (handles the case where the inline script
  // wrote the class before React booted, but state could disagree)
  useEffect(() => {
    applyThemeToDom(theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setTheme = useCallback(
    (pref: ThemePreference) => applyPreference(pref),
    [applyPreference],
  );

  const toggleTheme = useCallback(() => {
    // Cycle: light → dark → system
    const next: Record<ThemePreference, ThemePreference> = {
      light: "dark",
      dark: "system",
      system: "light",
    };
    applyPreference(next[preference]);
  }, [preference, applyPreference]);

  return (
    <ThemeContext.Provider value={{ theme, preference, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within <ThemeProvider>");
  return ctx;
}
