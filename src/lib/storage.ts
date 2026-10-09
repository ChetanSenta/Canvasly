import { Shape } from "@/lib/store/canvasStore";

// Storage keys
const STORAGE_KEYS = {
  CANVAS_STATE: "liveboard_canvas_state",
  CANVAS_METADATA: "liveboard_canvas_metadata",
  AUTO_SAVE_TIMESTAMP: "liveboard_autosave_timestamp",
};

// Canvas state interface for persistence
export interface CanvasState {
  shapes: Shape[];
  zoom: number;
  panOffset: { x: number; y: number };
  lastModified: string;
  version: string;
}

// Canvas metadata
export interface CanvasMetadata {
  name: string;
  createdAt: string;
  lastModified: string;
  version: string;
}

// Save canvas state to localStorage
export const saveCanvasState = (state: CanvasState): boolean => {
  try {
    localStorage.setItem(STORAGE_KEYS.CANVAS_STATE, JSON.stringify(state));
    localStorage.setItem(STORAGE_KEYS.AUTO_SAVE_TIMESTAMP, new Date().toISOString());
    return true;
  } catch (error) {
    console.error("Failed to save canvas state:", error);
    return false;
  }
};

// Load canvas state from localStorage
export const loadCanvasState = (): CanvasState | null => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.CANVAS_STATE);
    if (!stored) return null;
    return JSON.parse(stored) as CanvasState;
  } catch (error) {
    console.error("Failed to load canvas state:", error);
    return null;
  }
};

// Save canvas metadata
export const saveCanvasMetadata = (metadata: CanvasMetadata): boolean => {
  try {
    localStorage.setItem(STORAGE_KEYS.CANVAS_METADATA, JSON.stringify(metadata));
    return true;
  } catch (error) {
    console.error("Failed to save canvas metadata:", error);
    return false;
  }
};

// Load canvas metadata
export const loadCanvasMetadata = (): CanvasMetadata | null => {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.CANVAS_METADATA);
    if (!stored) return null;
    return JSON.parse(stored) as CanvasMetadata;
  } catch (error) {
    console.error("Failed to load canvas metadata:", error);
    return null;
  }
};

// Clear all saved data
export const clearCanvasStorage = (): boolean => {
  try {
    localStorage.removeItem(STORAGE_KEYS.CANVAS_STATE);
    localStorage.removeItem(STORAGE_KEYS.CANVAS_METADATA);
    localStorage.removeItem(STORAGE_KEYS.AUTO_SAVE_TIMESTAMP);
    return true;
  } catch (error) {
    console.error("Failed to clear canvas storage:", error);
    return false;
  }
};

// Get last auto-save timestamp
export const getLastAutoSaveTime = (): Date | null => {
  try {
    const timestamp = localStorage.getItem(STORAGE_KEYS.AUTO_SAVE_TIMESTAMP);
    return timestamp ? new Date(timestamp) : null;
  } catch (error) {
    console.error("Failed to get last auto-save time:", error);
    return null;
  }
};

// Export canvas to JSON file
export const exportToJSON = (state: CanvasState, filename: string = "canvas.liveboard"): void => {
  try {
    const dataStr = JSON.stringify(state, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Failed to export to JSON:", error);
  }
};

// Import canvas from JSON file
export const importFromJSON = (file: File): Promise<CanvasState> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const state = JSON.parse(e.target?.result as string) as CanvasState;
        resolve(state);
      } catch (error) {
        reject(new Error("Invalid JSON file"));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
};

// Export canvas to PNG
export const exportToPNG = async (
  stageRef: any,
  options: {
    scale?: number;
    backgroundColor?: string;
    filename?: string;
  } = {}
): Promise<void> => {
  try {
    const {
      scale = 2,
      backgroundColor = "transparent",
      filename = "canvas.png",
    } = options;

    if (!stageRef.current) {
      throw new Error("Stage reference not available");
    }

    const uri = stageRef.current.toDataURL({
      pixelRatio: scale,
      mimeType: "image/png",
      ...(backgroundColor !== "transparent" && { backgroundColor }),
    });

    const link = document.createElement("a");
    link.download = filename;
    link.href = uri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error("Failed to export to PNG:", error);
    throw error;
  }
};

// Export canvas to SVG
export const exportToSVG = async (
  stageRef: any,
  options: {
    backgroundColor?: string;
    filename?: string;
  } = {}
): Promise<void> => {
  try {
    const { backgroundColor = "transparent", filename = "canvas.svg" } = options;

    if (!stageRef.current) {
      throw new Error("Stage reference not available");
    }

    // Get SVG data from stage
    const uri = stageRef.current.toDataURL({
      mimeType: "image/svg+xml",
      ...(backgroundColor !== "transparent" && { backgroundColor }),
    });

    const link = document.createElement("a");
    link.download = filename;
    link.href = uri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error("Failed to export to SVG:", error);
    throw error;
  }
};
