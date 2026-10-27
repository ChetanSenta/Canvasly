import { create } from "zustand";
import { MIN_ZOOM, MAX_ZOOM } from "@/lib/geometry";

export type ToolType =
  | "select"
  | "hand"
  | "laser"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "line"
  | "arrow"
  | "pencil"
  | "text"
  | "image"
  | "eraser"
  | "library"; // armed library-shape draw (see libraryShape)

export const SLOPPINESS_OPTIONS = [
  { value: 0, label: "Smooth" },
  { value: 1, label: "Natural" },
  { value: 2, label: "Rough" },
] as const;

export type Sloppiness = (typeof SLOPPINESS_OPTIONS)[number]["value"];

export function normalizeSloppiness(value: unknown): Sloppiness {
  const numberValue = typeof value === "number" && Number.isFinite(value) ? value : 1;
  return Math.min(2, Math.max(0, Math.round(numberValue))) as Sloppiness;
}

export interface ToolSettings {
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle: "solid" | "dashed" | "dotted";
  edges: "straight" | "rounded";
  sloppiness: Sloppiness; // smooth | natural | rough
  opacity: number;

  // text specific
  fontFamily: string;
  fontSize: number;
  textAlign: "left" | "center" | "right";
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
}

function initialToolSettingsOpen(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = window.localStorage.getItem("live-board:tool-settings-open");
    return stored === null ? true : stored !== "false";
  } catch {
    return true;
  }
}

export const defaultToolSettings: ToolSettings = {
  stroke: "#1f2937",
  fill: "transparent",
  strokeWidth: 4,
  strokeStyle: "solid",
  edges: "rounded",
  sloppiness: 1,
  opacity: 1,

  fontFamily: "Inter",
  fontSize: 20,
  textAlign: "left",
  bold: false,
  italic: false,
  underline: false,
  strike: false,
};

interface UIState {
  activeTool: ToolType;
  toolSettings: ToolSettings;
  selectedIds: string[];
  viewport: { x: number; y: number; zoom: number };
  // Shape library: the shape id armed for drag-to-draw (activeTool "library").
  libraryShape: string | null;
  // Shape library panel visibility + last-open tab.
  libraryPanel: { open: boolean; tab: "shapes" | "diagrams" | "components" };
  toolSettingsOpen: boolean;
  /** True once the user has drawn/pasted/used a tool — hides the empty state. */
  hasInteracted: boolean;

  // Actions
  setActiveTool: (tool: ToolType) => void;
  updateToolSettings: (settings: Partial<ToolSettings>) => void;
  setSelectedIds: (ids: string[]) => void;
  setViewport: (viewport: Partial<UIState["viewport"]>) => void;
  setLibraryShape: (shapeId: string | null) => void;
  setLibraryPanel: (patch: Partial<UIState["libraryPanel"]>) => void;
  setToolSettingsOpen: (open: boolean) => void;
  markInteracted: () => void;
}

/** Zoom is always clamped to 10%–400% wherever it is set. */
export function clampZoom(zoom: number): number {
  return Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);
}

export const useUIStore = create<UIState>((set) => ({
  activeTool: "select",
  toolSettings: defaultToolSettings,
  selectedIds: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  libraryShape: null,
  libraryPanel: { open: false, tab: "shapes" },
  toolSettingsOpen: initialToolSettingsOpen(),
  hasInteracted: false,

  setActiveTool: (tool) => set({ activeTool: tool }),
  updateToolSettings: (settings) => set((state) => ({
    toolSettings: { ...state.toolSettings, ...settings }
  })),
  setSelectedIds: (ids) => set({ selectedIds: ids }),
  setViewport: (update) => set((state) => ({
    viewport: {
      ...state.viewport,
      ...update,
      ...(update.zoom !== undefined ? { zoom: clampZoom(update.zoom) } : {}),
    }
  })),
  setLibraryShape: (shapeId) => set({ libraryShape: shapeId }),
  setLibraryPanel: (patch) => set((state) => ({
    libraryPanel: { ...state.libraryPanel, ...patch }
  })),
  setToolSettingsOpen: (open) => {
    try {
      window.localStorage.setItem("live-board:tool-settings-open", String(open));
    } catch {
      // Keep the state for the current session when storage is unavailable.
    }
    set({ toolSettingsOpen: open });
  },
  markInteracted: () => set({ hasInteracted: true }),
}));
