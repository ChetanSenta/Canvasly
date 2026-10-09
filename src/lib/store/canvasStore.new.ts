import { create } from "zustand";

// Element types
export type ElementType = "rectangle" | "ellipse" | "line" | "arrow" | "text" | "note" | "freedraw";

// Fill styles
export type FillStyle = "solid" | "hachure" | "cross-hatch";

// Stroke styles
export type StrokeStyle = "solid" | "dashed" | "dotted";

// Base element interface
export interface Element {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  roughness: number;
  opacity: number;
  fillStyle?: FillStyle;
  strokeStyle?: StrokeStyle;
  // For lines and arrows
  points?: number[][];
  // For text
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  textAlign?: "left" | "center" | "right";
}

// Viewport state
export interface Viewport {
  scrollX: number;
  scrollY: number;
  zoom: number;
}

// History state for undo/redo
interface HistoryState {
  past: Element[][];
  future: Element[][];
}

// Store state
interface CanvasStore {
  // Elements
  elements: Element[];

  // Viewport
  viewport: Viewport;

  // Tool selection
  activeTool: ElementType | "select";

  // Selection
  selectedIds: Set<string>;

  // History
  history: HistoryState;

  // Actions
  setActiveTool: (tool: ElementType | "select") => void;
  setViewport: (viewport: Partial<Viewport>) => void;
  addElement: (element: Element) => void;
  updateElement: (id: string, updates: Partial<Element>) => void;
  deleteElements: (ids: string[]) => void;
  clearSelection: () => void;
  selectElement: (id: string, addToSelection?: boolean) => void;
  selectMultiple: (ids: string[]) => void;

  // History
  saveToHistory: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  // Canvas management
  clearCanvas: () => void;
  loadCanvas: (elements: Element[]) => void;
}

export const useCanvasStore = create<CanvasStore>((set, get) => ({
  // Initial state
  elements: [],
  viewport: {
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
  },
  activeTool: "select",
  selectedIds: new Set(),
  history: {
    past: [],
    future: [],
  },

  // Actions
  setActiveTool: (tool) => set({ activeTool: tool }),

  setViewport: (updates) =>
    set((state) => ({
      viewport: { ...state.viewport, ...updates },
    })),

  addElement: (element) => {
    get().saveToHistory();
    set((state) => ({
      elements: [...state.elements, element],
    }));
  },

  updateElement: (id, updates) =>
    set((state) => ({
      elements: state.elements.map((el) =>
        el.id === id ? { ...el, ...updates } : el
      ),
    })),

  deleteElements: (ids) => {
    get().saveToHistory();
    set((state) => ({
      elements: state.elements.filter((el) => !ids.includes(el.id)),
      selectedIds: new Set(
        Array.from(state.selectedIds).filter((id) => !ids.includes(id))
      ),
    }));
  },

  clearSelection: () => set({ selectedIds: new Set() }),

  selectElement: (id, addToSelection = false) =>
    set((state) => {
      if (addToSelection) {
        const newSelection = new Set(state.selectedIds);
        if (newSelection.has(id)) {
          newSelection.delete(id);
        } else {
          newSelection.add(id);
        }
        return { selectedIds: newSelection };
      }
      return { selectedIds: new Set([id]) };
    }),

  selectMultiple: (ids) => set({ selectedIds: new Set(ids) }),

  // History management
  saveToHistory: () => {
    const state = get();
    const snapshot = JSON.parse(JSON.stringify(state.elements));
    set({
      history: {
        past: [...state.history.past, snapshot].slice(-50), // Keep last 50 states
        future: [],
      },
    });
  },

  undo: () => {
    const state = get();
    if (state.history.past.length === 0) return;

    const previous = state.history.past[state.history.past.length - 1];
    const newPast = state.history.past.slice(0, -1);

    set({
      elements: previous,
      history: {
        past: newPast,
        future: [state.elements, ...state.history.future],
      },
      selectedIds: new Set(),
    });
  },

  redo: () => {
    const state = get();
    if (state.history.future.length === 0) return;

    const next = state.history.future[0];
    const newFuture = state.history.future.slice(1);

    set({
      elements: next,
      history: {
        past: [...state.history.past, state.elements],
        future: newFuture,
      },
      selectedIds: new Set(),
    });
  },

  canUndo: () => get().history.past.length > 0,
  canRedo: () => get().history.future.length > 0,

  // Canvas management
  clearCanvas: () => {
    get().saveToHistory();
    set({ elements: [], selectedIds: new Set() });
  },

  loadCanvas: (elements) => {
    set({
      elements,
      selectedIds: new Set(),
      history: { past: [], future: [] }
    });
  },
}));
