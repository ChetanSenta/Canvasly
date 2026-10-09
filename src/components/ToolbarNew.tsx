"use client";

import { useCanvasStore } from "@/lib/store/canvasStore.new";
import { ElementType } from "@/lib/store/canvasStore.new";
import {
  MousePointer2,
  Square,
  Circle as CircleIcon,
  Minus,
  MoveRight,
  Type,
  StickyNote,
  MoreHorizontal,
  Pen,
} from "lucide-react";

const tools: Array<{
  id: ElementType | "select";
  label: string;
  icon: any;
  shortcut?: string;
}> = [
  { id: "select", label: "Select", icon: MousePointer2, shortcut: "V" },
  { id: "rectangle", label: "Rectangle", icon: Square, shortcut: "R" },
  { id: "ellipse", label: "Ellipse", icon: CircleIcon, shortcut: "O" },
  { id: "line", label: "Line", icon: Minus, shortcut: "L" },
  { id: "arrow", label: "Arrow", icon: MoveRight, shortcut: "A" },
  { id: "text", label: "Text", icon: Type, shortcut: "T" },
  { id: "note", label: "Note", icon: StickyNote, shortcut: "N" },
  { id: "freedraw", label: "Draw", icon: Pen, shortcut: "P" },
];

export default function Toolbar() {
  const { activeTool, setActiveTool } = useCanvasStore();

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white rounded-xl shadow-lg px-2 py-1.5 flex items-center gap-1 z-10">
      {tools.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;

        return (
          <button
            key={tool.id}
            onClick={() => setActiveTool(tool.id)}
            className={`p-2.5 rounded-lg transition-all ${
              isActive
                ? "bg-blue-100 text-blue-600"
                : "text-neutral-700 hover:bg-neutral-100"
            }`}
            title={`${tool.label}${tool.shortcut ? ` (${tool.shortcut})` : ""}`}
          >
            <Icon className="w-5 h-5" />
          </button>
        );
      })}

      <div className="w-px h-6 bg-neutral-200 mx-1" />

      <button
        className="p-2.5 rounded-lg text-neutral-700 hover:bg-neutral-100"
        title="More tools"
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>
    </div>
  );
}
