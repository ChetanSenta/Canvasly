"use client";

import { useEffect, useRef } from "react";
import { useCanvasStore } from "@/lib/store/canvasStore";
import { saveCanvasState, loadCanvasState, CanvasState } from "@/lib/storage";

// Auto-save interval in milliseconds (5 seconds)
const AUTO_SAVE_INTERVAL = 5000;

export function useAutoSave() {
  const { shapes, zoom, panOffset } = useCanvasStore();
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSaveRef = useRef<string>("");

  useEffect(() => {
    // Debounced auto-save
    const currentState = JSON.stringify({ shapes, zoom, panOffset });

    // Only save if state has changed
    if (currentState === lastSaveRef.current) {
      return;
    }

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set new timeout
    saveTimeoutRef.current = setTimeout(() => {
      const state: CanvasState = {
        shapes,
        zoom,
        panOffset,
        lastModified: new Date().toISOString(),
        version: "1.0.0",
      };

      const success = saveCanvasState(state);
      if (success) {
        lastSaveRef.current = currentState;
        console.log("Auto-saved at", new Date().toISOString());
      }
    }, AUTO_SAVE_INTERVAL);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [shapes, zoom, panOffset]);

  // Load on mount
  useEffect(() => {
    const loadState = () => {
      const savedState = loadCanvasState();
      if (savedState && savedState.shapes.length > 0) {
        const shouldLoad = window.confirm(
          "Found a previously saved canvas. Would you like to restore it?"
        );

        if (shouldLoad) {
          const { loadCanvas } = useCanvasStore.getState();
          loadCanvas(savedState.shapes, savedState.zoom, savedState.panOffset);
        }
      }
    };

    loadState();
  }, []);
}

export function useLoadCanvas() {
  const { loadCanvas } = useCanvasStore();

  return (state: CanvasState) => {
    loadCanvas(state.shapes, state.zoom, state.panOffset);
  };
}
