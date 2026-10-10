import { create } from "zustand";

/**
 * Theme (Phase 13): `.dark` class on <html> remaps every design token via
 * the CSS variables in globals.css. First visit follows the system
 * preference; the user's toggle is persisted to localStorage.
 */

export type Theme = "light" | "dark";

const STORAGE_KEY = "live-board:theme";

function readStoredTheme(): Theme | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "dark" || v === "light" ? v : null;
  } catch {
    return null; // private mode / storage blocked
  }
}

function systemTheme(): Theme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

interface ThemeState {
  theme: Theme;
  /** Resolve stored/system preference and apply it (call once on mount). */
  init: () => void;
  toggle: () => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: "light",
  init: () => {
    const theme = readStoredTheme() ?? systemTheme();
    applyTheme(theme);
    set({ theme });
  },
  toggle: () =>
    set((s) => {
      const theme: Theme = s.theme === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        // storage blocked — the class still applies for this session
      }
      applyTheme(theme);
      return { theme };
    }),
}));
