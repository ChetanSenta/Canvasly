import { create } from "zustand";
import { useUIStore, defaultToolSettings } from "./uiStore";

/**
 * Theme (Phase 13): `.dark` class on <html> remaps every design token via
 * the CSS variables in globals.css. First visit follows the system
 * preference; the user's toggle is persisted to localStorage.
 */

export type Theme = "light" | "dark";

const STORAGE_KEY = "live-board:theme";

/** The two ends of the default-stroke flip (see --stroke-default). */
const LIGHT_DEFAULT_STROKE = defaultToolSettings.stroke; // #1f2937
const DARK_DEFAULT_STROKE = "#e5e7eb";

/** Keep the default ink visible on transparent drawings without changing saved colors. */
export function canvasStrokeForTheme(stroke: string, fill: string, theme: Theme): string {
  if (fill !== "transparent" || (stroke !== LIGHT_DEFAULT_STROKE && stroke !== DARK_DEFAULT_STROKE)) return stroke;
  return theme === "dark" ? DARK_DEFAULT_STROKE : LIGHT_DEFAULT_STROKE;
}

/**
 * When the theme changes, a still-default black stroke becomes the light
 * default (and vice versa) so new drawings stay visible. User-chosen
 * colors are left alone.
 */
function syncDefaultStroke(theme: Theme): void {
  const ui = useUIStore.getState();
  const stroke = ui.toolSettings.stroke;
  if (theme === "dark" && stroke === LIGHT_DEFAULT_STROKE) {
    ui.updateToolSettings({ stroke: DARK_DEFAULT_STROKE });
  } else if (theme === "light" && stroke === DARK_DEFAULT_STROKE) {
    ui.updateToolSettings({ stroke: LIGHT_DEFAULT_STROKE });
  }
}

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
    syncDefaultStroke(theme);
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
      syncDefaultStroke(theme);
      return { theme };
    }),
}));
