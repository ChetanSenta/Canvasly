"use client";

import { useRef, useState } from "react";
import { useCanvasStore } from "@/lib/store/canvasStore";
import {
  exportToJSON,
  importFromJSON,
  exportToPNG,
  exportToSVG,
  clearCanvasStorage,
  CanvasState,
} from "@/lib/storage";
import { getAllTemplates } from "@/lib/templates";
import {
  Download,
  Upload,
  FileJson,
  Image as ImageIcon,
  FileType,
  Trash2,
  FileText,
  X,
  Layout,
} from "lucide-react";

interface FileMenuProps {
  stageRef: React.RefObject<any>;
  onClose: () => void;
}

export default function FileMenu({ stageRef, onClose }: FileMenuProps) {
  const { shapes, zoom, panOffset, clearCanvas, loadCanvas } = useCanvasStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const templates = getAllTemplates();

  const handleExportJSON = () => {
    const state: CanvasState = {
      shapes,
      zoom,
      panOffset,
      lastModified: new Date().toISOString(),
      version: "1.0.0",
    };
    exportToJSON(state);
    onClose();
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const state = await importFromJSON(file);
      loadCanvas(state.shapes, state.zoom, state.panOffset);
      onClose();
    } catch (error) {
      alert("Failed to import file. Please make sure it's a valid .liveboard file.");
    }
  };

  const handleExportPNG = async () => {
    try {
      await exportToPNG(stageRef, {
        scale: 2,
        backgroundColor: "white",
        filename: `canvas-${Date.now()}.png`,
      });
      onClose();
    } catch (error) {
      alert("Failed to export PNG");
    }
  };

  const handleExportSVG = async () => {
    try {
      await exportToSVG(stageRef, {
        backgroundColor: "transparent",
        filename: `canvas-${Date.now()}.svg`,
      });
      onClose();
    } catch (error) {
      alert("Failed to export SVG");
    }
  };

  const handleClearCanvas = () => {
    const confirm = window.confirm(
      "Are you sure you want to clear the canvas? This action cannot be undone."
    );
    if (confirm) {
      clearCanvas();
      clearCanvasStorage();
      onClose();
    }
  };

  const handleNewCanvas = () => {
    if (shapes.length > 0) {
      const confirm = window.confirm(
        "Create a new canvas? Your current work will be saved automatically."
      );
      if (confirm) {
        clearCanvas();
        onClose();
      }
    }
  };

  const handleLoadTemplate = (templateId: string) => {
    const template = templates.find((t) => t.id === templateId);
    if (!template) return;

    const shouldLoad = shapes.length === 0 || window.confirm(
      `Load template "${template.name}"? This will replace your current canvas.`
    );

    if (shouldLoad) {
      clearCanvas();
      loadCanvas(
        template.shapes,
        template.defaultZoom,
        template.defaultPanOffset
      );
      setShowTemplates(false);
      onClose();
    }
  };

  const MenuItem = ({
    icon: Icon,
    label,
    onClick,
    danger = false,
  }: {
    icon: any;
    label: string;
    onClick: () => void;
    danger?: boolean;
  }) => (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
        danger
          ? "text-red-600 hover:bg-red-50"
          : "text-neutral-700 hover:bg-neutral-100"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );

  const Divider = () => <div className="h-px bg-neutral-200 my-1" />;

  return (
    <>
      <div className="absolute top-16 left-4 z-30 bg-white rounded-xl shadow-lg border border-neutral-200 py-2 min-w-[220px]">
        <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-200">
          <h3 className="font-semibold text-sm">File</h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-neutral-100 rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-1">
          <MenuItem icon={FileText} label="New Canvas" onClick={handleNewCanvas} />
          <MenuItem
            icon={Layout}
            label="Templates"
            onClick={() => setShowTemplates(!showTemplates)}
          />

          <Divider />

          <MenuItem icon={Download} label="Save as JSON" onClick={handleExportJSON} />
          <MenuItem
            icon={Upload}
            label="Open JSON"
            onClick={() => fileInputRef.current?.click()}
          />

          <Divider />

          <MenuItem icon={ImageIcon} label="Export as PNG" onClick={handleExportPNG} />
          <MenuItem icon={FileType} label="Export as SVG" onClick={handleExportSVG} />

          <Divider />

          <MenuItem icon={Trash2} label="Clear Canvas" onClick={handleClearCanvas} danger />
        </div>

        <div className="px-4 py-2 text-xs text-neutral-500 border-t border-neutral-200">
          Auto-save: Active
        </div>
      </div>

      {/* Templates Panel */}
      {showTemplates && (
        <div className="absolute top-16 left-60 z-30 bg-white rounded-xl shadow-lg border border-neutral-200 py-2 w-80">
          <div className="px-4 py-2 border-b border-neutral-200">
            <h3 className="font-semibold text-sm">Templates</h3>
          </div>
          <div className="p-2 space-y-1 max-h-[400px] overflow-y-auto">
            {templates.map((template) => (
              <button
                key={template.id}
                onClick={() => handleLoadTemplate(template.id)}
                className="w-full text-left p-3 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                <div className="font-medium text-sm">{template.name}</div>
                <div className="text-xs text-neutral-500 mt-0.5">
                  {template.description}
                </div>
                <div className="text-xs text-neutral-400 mt-1">{template.category}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".liveboard,.json"
        onChange={handleImportJSON}
        className="hidden"
      />
    </>
  );
}
