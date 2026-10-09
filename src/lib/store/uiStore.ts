import { create } from "zustand";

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
  | "eraser";

export interface ToolSettings {
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle: "solid" | "dashed" | "dotted";
  edges: "straight" | "rounded";
  sloppiness: 0 | 1 | 2; // smooth | natural | rough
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

  // Actions
  setActiveTool: (tool: ToolType) => void;
  updateToolSettings: (settings: Partial<ToolSettings>) => void;
  setSelectedIds: (ids: string[]) => void;
  setViewport: (viewport: Partial<UIState["viewport"]>) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeTool: "select",
  toolSettings: defaultToolSettings,
  selectedIds: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  setActiveTool: (tool) => set({ activeTool: tool }),
  updateToolSettings: (settings) => set((state) => ({
    toolSettings: { ...state.toolSettings, ...settings }
  })),
  setSelectedIds: (ids) => set({ selectedIds: ids }),
  setViewport: (update) => set((state) => ({
    viewport: { ...state.viewport, ...update }
  })),
}));
