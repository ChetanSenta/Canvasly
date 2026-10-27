"use client";

import { useUIStore, ToolType } from "@/lib/store/uiStore";
import { useElementStore } from "@/lib/store/elementStore";
import {
  MousePointer2, Hand, WandSparkles, Square, Diamond, Circle,
  MoveRight, Minus, Pencil, Eraser, Type, Image as ImageIcon,
  Sparkles, MoreHorizontal, Component, SlidersHorizontal, Keyboard,
  Command as CommandIcon, Moon, Sun, Link2, Users,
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
import { usePresence } from "@/hooks/usePresence";
import { copyInviteLink } from "@/lib/share";
import { toast } from "@/lib/store/toastStore";

const toolGroups = [
  [{ id: "select", icon: MousePointer2, hotkey: "V", label: "Select" }],
  [
    { id: "hand", icon: Hand, hotkey: "H", label: "Hand (pan)" },
    { id: "laser", icon: WandSparkles, hotkey: "K", label: "Laser pointer" }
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

/**
 * Controlled tooltip: closes on pointer leave, blur, and immediately on
 * click or when its tool becomes active via a keyboard shortcut (the
 * `active` flag simply gates the rendered open state — no side effects).
 * Content renders through a portal (see ui/tooltip) so it never clips.
 */
function HintedTooltip({ label, hotkey, active, children }: {
  label: string;
  hotkey?: string;
  /** When true (tool activated by click or shortcut), the tooltip closes. */
  active?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open && !active} onOpenChange={setOpen}>
      {/* Radix composes handlers with asChild — click closes the tooltip
          while the child's own onClick still runs. */}
      <TooltipTrigger asChild onClick={() => setOpen(false)}>
        {children}
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={8} className="z-menu flex items-center gap-2">
        <span>{label}</span>
        {hotkey && (
          <kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-text-muted">
            {hotkey}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * The centered tool strip. Positioned by <TopBar> in its middle grid
 * column on md+; pinned bottom (scrollable) below md. The dynamic hint
 * is a fixed pill below the strip — never overlapping tooltips.
 */
export function TopToolbar({ onShowShortcuts, onShowPalette }: {
  onShowShortcuts?: () => void;
  onShowPalette?: () => void;
}) {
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
  // Any toolbar tooltip open? The hint pill hides while one is showing.
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const router = useRouter();
  const roomId = useRoomStore((s) => s.roomId);
  const status = useRoomStore((s) => s.status);
  const peers = usePresence();

  // Command palette dispatches this so Export can be opened from anywhere.
  useEffect(() => {
    const onOpenExport = () => setExportOpen(true);
    window.addEventListener("live-board:open-export", onOpenExport);
    return () => window.removeEventListener("live-board:open-export", onOpenExport);
  }, []);

  const handleResetView = () => setViewport({ x: 0, y: 0, zoom: 1 });
  const handleClearCanvas = () => clearElements();

  const copyLink = async () => {
    if (!roomId) return;
    const ok = await copyInviteLink(roomId);
    if (ok) toast("Link copied — invite someone to this board", "success");
    else toast("Couldn't copy the link — clipboard is unavailable", "error");
  };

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

  const iconBtn = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors";
  const inactiveBtn = "text-text-muted hover:bg-surface-2 hover:text-text-strong";
  const activeBtn = "bg-surface-active text-text-strong";

  return (
    <>
      {/* Tooltips only ever open from hover/focus inside this strip, so
          "pointer over strip" ≈ "a tooltip may be showing" — the hint pill
          hides while the pointer is here to avoid any collision. */}
      <div
        onMouseEnter={() => setTooltipOpen(true)}
        onMouseLeave={() => setTooltipOpen(false)}
        className="pointer-events-auto no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-border bg-surface p-1 shadow-toolbar max-md:fixed max-md:inset-x-2 max-md:bottom-2 max-md:z-bottombar max-md:justify-start"
      >
        <TooltipProvider delayDuration={200}>
          {toolGroups.map((group, gIdx) => (
            <div key={gIdx} className="flex shrink-0 items-center gap-0.5">
              {group.map((tool) => {
                const Icon = tool.icon;
                const isActive = activeTool === tool.id;
                return (
                  <HintedTooltip key={tool.id} label={tool.label} hotkey={tool.hotkey} active={isActive}>
                    <button
                      onClick={() => setActiveTool(tool.id as ToolType)}
                      aria-label={`${tool.label} (${tool.hotkey})`}
                      aria-pressed={isActive}
                      className={`${iconBtn} ${isActive ? activeBtn : inactiveBtn}`}
                    >
                      <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                    </button>
                  </HintedTooltip>
                );
              })}
              {gIdx < toolGroups.length - 1 && <div className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden />}
            </div>
          ))}

          <div className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden />

          <HintedTooltip label="Developer components">
            <button
              onClick={() => setLibraryPanel({
                open: !(libraryOpen && libraryTab === "components"),
                tab: "components",
              })}
              aria-label="Developer components"
              aria-pressed={libraryOpen && libraryTab === "components"}
              className={`${iconBtn} ${libraryOpen && libraryTab === "components" ? activeBtn : inactiveBtn}`}
            >
              <Component className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          </HintedTooltip>

          <HintedTooltip label="Tool settings" hotkey="⌘.">
            <button
              onClick={() => setToolSettingsOpen(!toolSettingsOpen)}
              aria-label="Tool settings"
              aria-pressed={toolSettingsOpen}
              className={`${iconBtn} ${toolSettingsOpen ? activeBtn : inactiveBtn}`}
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          </HintedTooltip>

          <HintedTooltip label="Command palette" hotkey="⌘K">
            <button
              onClick={() => onShowPalette?.()}
              aria-label="Open command palette (Ctrl/Cmd+K)"
              className={`${iconBtn} ${inactiveBtn}`}
            >
              <CommandIcon className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          </HintedTooltip>

          {/* AI Sparkle */}
          <HintedTooltip label="AI features — coming soon">
            <button disabled aria-label="AI features (coming soon)" className={`${iconBtn} cursor-not-allowed text-text-muted opacity-50`}>
              <Sparkles className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          </HintedTooltip>

          {/* More (...) menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button aria-label="More options" className={`${iconBtn} ${inactiveBtn}`}>
                <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={2} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[240px] p-2">
              {/* Room info & share — visible fallback below lg where the
                  top-bar room pill and Live pill are hidden. */}
              {roomId && (
                <>
                  <div className="flex items-center justify-between px-2 py-1.5 text-xs text-text-muted lg:hidden">
                    <span className="truncate font-mono">{roomId}</span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" aria-hidden />
                      {peers.length}
                    </span>
                  </div>
                  <DropdownMenuItem onSelect={copyLink} className="lg:hidden">
                    <Link2 className="mr-2 h-4 w-4" aria-hidden /> Copy invite link
                  </DropdownMenuItem>
                  <div className="px-2 py-1.5 text-xs text-text-muted lg:hidden">
                    Status: {status === "live" ? "Live" : status === "offline" ? "Reconnecting…" : "Connecting…"}
                  </div>
                  <DropdownMenuSeparator className="lg:hidden" />
                </>
              )}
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
                <span className="flex items-center gap-2">
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </span>
                <span className="text-text-muted">⇧⌘D</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onShowShortcuts?.()} className="flex justify-between">
                <span className="flex items-center gap-2">
                  <Keyboard className="h-4 w-4" /> Keyboard shortcuts
                </span>
                <span className="text-text-muted">?</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleClearCanvas} className="text-danger font-semibold focus:text-danger focus:bg-danger/10">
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

      {/* Per-tool hint: fixed pill centered below the toolbar, never
          colliding with tooltips (hidden while one is open; md+ only). */}
      <HintLine hidden={tooltipOpen} />

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </>
  );
}

/** Per-tool hint, fixed-positioned under the top bar (md+ only). */
function HintLine({ hidden }: { hidden: boolean }) {
  const activeTool = useUIStore((s) => s.activeTool);

  let hint = "";
  switch (activeTool) {
    case "select": hint = "Click to select · drag to multi-select · double-click a shape to label it"; break;
    case "rectangle":
    case "ellipse":
    case "diamond":
      hint = `Drag to draw a ${activeTool} · hold Shift for a perfect ${activeTool === "rectangle" ? "square" : activeTool === "ellipse" ? "circle" : "rhombus"} · hold Alt to draw from the center`; break;
    case "text": hint = "Click anywhere to add text · Esc to finish"; break;
    case "line":
    case "arrow":
      hint = "Drag to draw · hold Shift to snap to angles · drag onto a shape to bind"; break;
    case "pencil": hint = "Drag to draw freely · release to finish"; break;
    case "eraser": hint = "Drag over elements to erase them"; break;
    case "hand": hint = "Drag to pan · or hold Space with any tool · scroll to pan, ⌘scroll to zoom"; break;
    case "laser": hint = "Drag to point — the trail fades away for everyone"; break;
    case "image": hint = "Click to place an image, or drag & drop / paste a file onto the canvas"; break;
    case "library": hint = "Drag to size the shape (Shift = square, Alt = from center) · Esc cancels"; break;
    default: hint = "";
  }

  if (!hint) return null;

  return (
    <div
      role="note"
      className={`pointer-events-none fixed left-1/2 top-16 z-panel hidden -translate-x-1/2 transition-opacity duration-150 md:block ${
        hidden ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="max-w-[min(90vw,44rem)] truncate rounded-full bg-surface/80 px-3 py-1 text-[11px] font-medium tracking-wide text-text-muted shadow-toolbar backdrop-blur-sm">
        {hint}
      </div>
    </div>
  );
}
