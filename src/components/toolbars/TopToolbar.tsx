"use client";

import { useUIStore, ToolType } from "@/lib/store/uiStore";
import { useElementStore } from "@/lib/store/elementStore";
import {
  MousePointer2, Hand, WandSparkles, Square, Diamond, Circle,
  MoveRight, Minus, Pencil, Eraser, Type, Image as ImageIcon,
  Sparkles, MoreHorizontal, Component, SlidersHorizontal
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { deleteSelection, layerAction } from "@/lib/actions";
import { useThemeStore } from "@/lib/store/themeStore";
import { ExportDialog } from "./ExportDialog";
import { useRouter } from "next/navigation";
import { useRoomStore } from "@/lib/store/roomStore";

const toolGroups = [
  [{ id: "select", icon: MousePointer2, hotkey: "V", label: "Select" }],
  [
    { id: "hand", icon: Hand, hotkey: "H", label: "Hand" },
    { id: "laser", icon: WandSparkles, hotkey: "K", label: "Laser" }
  ],
  [
    { id: "rectangle", icon: Square, hotkey: "R", label: "Rectangle" },
    { id: "diamond", icon: Diamond, hotkey: "D", label: "Diamond" },
    { id: "ellipse", icon: Circle, hotkey: "O", label: "Ellipse" }
  ],
  [
    { id: "arrow", icon: MoveRight, hotkey: "A", label: "Arrow" },
    { id: "line", icon: Minus, hotkey: "L", label: "Line" },
    { id: "pencil", icon: Pencil, hotkey: "P", label: "Pencil" },
    { id: "eraser", icon: Eraser, hotkey: "E", label: "Eraser" }
  ],
  [
    { id: "text", icon: Type, hotkey: "T", label: "Text" },
    { id: "image", icon: ImageIcon, hotkey: "I", label: "Image" }
  ]
] as const;

export function TopToolbar() {
  const activeTool = useUIStore((s) => s.activeTool);
  const setActiveTool = useUIStore((s) => s.setActiveTool);
  const setViewport = useUIStore((s) => s.setViewport);
  const clearElements = useElementStore((s) => s.clear);
  const hasSelection = useUIStore((s) => s.selectedIds.length > 0);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggle);
  const libraryOpen = useUIStore((s) => s.libraryPanel.open);
  const setLibraryPanel = useUIStore((s) => s.setLibraryPanel);
  const libraryTab = useUIStore((s) => s.libraryPanel.tab);
  const toolSettingsOpen = useUIStore((s) => s.toolSettingsOpen);
  const setToolSettingsOpen = useUIStore((s) => s.setToolSettingsOpen);
  const [exportOpen, setExportOpen] = useState(false);
  const router = useRouter();
  const roomId = useRoomStore((s) => s.roomId);

  const handleResetView = () => setViewport({ x: 0, y: 0, zoom: 1 });
  const handleClearCanvas = () => clearElements();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in input, or if a modifier combo is pressed
      // (Ctrl+Z/A/C/V etc. must not switch tools)
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Shift combos (⇧S/⇧D library hotkeys, ⇧⌘D theme) must not switch tools.
      if (e.shiftKey) return;

      const key = e.key.toUpperCase();
      for (const group of toolGroups) {
        for (const tool of group) {
          if (tool.hotkey === key) {
            setActiveTool(tool.id as ToolType);
            break;
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setActiveTool]);

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2">
      <div className="flex items-center bg-surface border border-border shadow-md rounded-xl p-1 gap-1">
        <TooltipProvider delayDuration={200}>
          {toolGroups.map((group, gIdx) => (
            <div key={gIdx} className="flex items-center gap-1">
              {group.map((tool) => {
                const Icon = tool.icon;
                const isActive = activeTool === tool.id;
                return (
                  <Tooltip key={tool.id}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => setActiveTool(tool.id as ToolType)}
                        aria-label={`${tool.label} (${tool.hotkey})`}
                        aria-pressed={isActive}
                        className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors relative ${
                          isActive
                            ? "bg-surface-active text-text-strong"
                            : "text-text-muted hover:bg-surface-2 hover:text-text-strong"
                        }`}
                      >
                        <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
                        <span className="absolute bottom-[2px] right-[4px] text-[8px] font-semibold opacity-70">
                          {tool.hotkey}
                        </span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={13}>
                      <span className="text-xs">{tool.label} &mdash; {tool.hotkey}</span>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
              {gIdx < toolGroups.length - 1 && <div className="w-px h-6 bg-border mx-1" />}
            </div>
          ))}

          <div className="w-px h-6 bg-border mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setLibraryPanel({
                  open: !(libraryOpen && libraryTab === "components"),
                  tab: "components",
                })}
                aria-label="Developer components"
                aria-pressed={libraryOpen && libraryTab === "components"}
                className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${
                  libraryOpen && libraryTab === "components"
                    ? "bg-surface-active text-text-strong"
                    : "text-text-muted hover:bg-surface-2 hover:text-text-strong"
                }`}
              >
                <Component className="w-5 h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={13}>
              <span className="text-xs">Developer components</span>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setToolSettingsOpen(!toolSettingsOpen)}
                aria-label="Tool Settings"
                aria-pressed={toolSettingsOpen}
                className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors ${toolSettingsOpen ? "bg-surface-active text-text-strong" : "text-text-muted hover:bg-surface-2 hover:text-text-strong"}`}
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={13}>
              <span className="text-xs">Tool Settings (Ctrl/Cmd+.)</span>
            </TooltipContent>
          </Tooltip>

          {/* AI Sparkle */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button disabled aria-label="AI features (coming soon)" className="w-9 h-9 flex items-center justify-center rounded-lg text-text-muted opacity-50 cursor-not-allowed">
                <Sparkles className="w-5 h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={13}>
              <span className="text-xs">Coming soon</span>
            </TooltipContent>
          </Tooltip>

          {/* More (...) menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button aria-label="More options" className="w-9 h-9 flex items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-text-strong">
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="p-2 min-w-[220px]">
              {/* Layers & selection (shared with context menu via lib/actions) */}
              <DropdownMenuItem disabled={!hasSelection} onSelect={() => layerAction("front")}>
                Bring to front
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!hasSelection} onSelect={() => layerAction("back")}>
                Send to back
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!hasSelection}
                onSelect={deleteSelection}
                className="text-danger flex justify-between"
              >
                Delete selection <span>Del</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={handleResetView}>Reset view</DropdownMenuItem>
              <DropdownMenuItem onSelect={toggleTheme} className="flex justify-between">
                <span>Dark mode</span>
                <span className="text-text-muted">
                  {theme === "dark" ? "On" : "Off"} · ⇧⌘D
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={handleClearCanvas}
                className="text-danger font-semibold focus:text-danger focus:bg-danger/10"
              >
                Clear canvas…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setExportOpen(true)}>
                Export &amp; import…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {/* BoardShell's unmount cleanup tears down the room on nav. */}
              <DropdownMenuItem
                disabled={!roomId}
                onSelect={() => router.push("/")}
                className="text-danger font-semibold focus:text-danger focus:bg-danger/10"
              >
                Leave room…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

        </TooltipProvider>
      </div>

      <HintLine />
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </div>
  );
}

function HintLine() {
  const activeTool = useUIStore((s) => s.activeTool);

  let hint = "";
  switch(activeTool) {
    case "select": hint = "Click to select, drag to multiple select."; break;
    case "rectangle":
    case "ellipse":
    case "diamond":
        hint = `Click and drag to draw a ${activeTool}. Hold Shift for a perfect shape.`;
        break;
    case "text": hint = "Click anywhere to add text."; break;
    case "line":
    case "arrow":
        hint = "Click and drag to draw. Hold Shift to snap to angles.";
        break;
    case "pencil": hint = "Click and drag to draw freely."; break;
    case "eraser": hint = "Click and drag over elements to erase them."; break;
    case "hand": hint = "Click and drag or press Space to pan the canvas."; break;
    case "laser": hint = "Hold and drag to point. The trail fades out."; break;
    case "image": hint = "Click to place an image, or drag & drop a file onto the canvas."; break;
    case "library": hint = "Drag to size the shape (Shift = square, Alt = from center). Esc cancels."; break;
    default: hint = "";
  }

  if (!hint) return null;

  return (
    <div className="text-[11px] font-medium text-text-muted tracking-wide">
      {hint}
    </div>
  );
}
