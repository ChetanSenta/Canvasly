"use client";

import { useCanvasStore } from "@/lib/store/canvasStore.new";
import { Download, Upload, Trash2, FileJson, Image } from "lucide-react";
import { useRef } from "react";

interface ExportMenuProps {
  onClose: () => void;
}

export default function ExportMenu({ onClose }: ExportMenuProps) {
  const { elements, clearCanvas } = useCanvasStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const exportJSON = () => {
    const data = JSON.stringify({ elements, version: "1.0" }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `drawing-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  const importJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (data.elements) {
          useCanvasStore.getState().loadCanvas(data.elements);
          onClose();
        }
      } catch (err) {
        alert("Failed to import file");
      }
    };
    reader.readAsText(file);
  };

  const handleClear = () => {
    if (confirm("Clear canvas? This cannot be undone.")) {
      clearCanvas();
      onClose();
    }
  };

  return (
    <>
      <div className="absolute bottom-20 right-4 z-20 bg-white rounded-lg shadow-lg border border-neutral-200 py-2 w-48">
        <button
          onClick={exportJSON}
          className="w-full flex items-center gap-3 px-4 py-2 hover:bg-neutral-100 text-sm"
        >
          <Download className="w-4 h-4" />
          Export JSON
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center gap-3 px-4 py-2 hover:bg-neutral-100 text-sm"
        >
          <Upload className="w-4 h-4" />
          Import JSON
        </button>

        <div className="h-px bg-neutral-200 my-1" />

        <button
          onClick={handleClear}
          className="w-full flex items-center gap-3 px-4 py-2 hover:bg-red-50 text-sm text-red-600"
        >
          <Trash2 className="w-4 h-4" />
          Clear Canvas
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={importJSON}
        className="hidden"
      />

      <div
        onClick={onClose}
        className="fixed inset-0 z-10"
      />
    </>
  );
}
