"use client";

import { isCanvasShortcut } from "@/lib/canvasKeyboard";
import { useUIStore, ToolType } from "@/lib/store/uiStore";
import { useElementStore } from "@/lib/store/elementStore";
import {
  MousePointer2, Hand, Square, Diamond, Circle,
  MoveRight, Minus, Pencil, Eraser, Type, Image as ImageIcon,
  MoreHorizontal, Component, SlidersHorizontal, Keyboard,
  Moon, Sun, Link2, Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuShortcut } from "@/components/ui/dropdown-menu";
import { deleteSelection, layerAction } from "@/lib/actions";
import { useThemeStore } from "@/lib/store/themeStore";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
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

/** Tools that never modify board data, so viewers may still use them. */
const READ_ONLY_TOOLS = new Set(["select", "hand"]);

/** Radix handles hover, focus, and Escape. Clicking a tool dismisses its hint. */
function HintedTooltip({ label, hotkey, children }: {
  label: string;
  hotkey?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      {/* Radix composes handlers with asChild — click closes the tooltip
          while the child's own onClick still runs. */}
      <TooltipTrigger asChild onClick={() => setOpen(false)}>
        {children}
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={8} className="board-tool-tooltip flex items-center gap-2">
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
export function TopToolbar({ onShowShortcuts }: {
  onShowShortcuts?: () => void;
}) {
  const activeTool = useUIStore((s) => s.activeTool);
  const hasStyleControls = useUIStore((s) => s.selectedIds.length > 0 || !READ_ONLY_TOOLS.has(s.activeTool) && s.activeTool !== "eraser");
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
  const [clearOpen, setClearOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const router = useRouter();
  const roomId = useRoomStore((s) => s.roomId);
  const status = useRoomStore((s) => s.status);
  const canEdit = useRoomStore((s) => s.canEdit);
  const peers = usePresence();

  const handleResetView = () => setViewport({ x: 0, y: 0, zoom: 1 });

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
      if (!isCanvasShortcut(e)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Shift combos (⇧S/⇧D library hotkeys, ⇧⌘D theme) must not switch tools.
      if (e.shiftKey) return;

      const key = e.key.toUpperCase();
      for (const group of toolGroups) {
        for (const tool of group) {
          if (tool.hotkey === key) {
            if (!canEdit && !READ_ONLY_TOOLS.has(tool.id)) return;
            setActiveTool(tool.id as ToolType);
            break;
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setActiveTool, canEdit]);

  const iconBtn = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg control-motion transition-colors max-md:h-11 max-md:w-11 md:max-lg:h-10 md:max-lg:w-10";
  const inactiveBtn = "text-text-muted hover:bg-surface-2 hover:text-text-strong";
  const panelBtn = "relative bg-surface-2 text-text-strong after:absolute after:bottom-0.5 after:left-1/2 after:h-0.5 after:w-3 after:-translate-x-1/2 after:rounded-full after:bg-current";
  const activeBtn = "bg-surface-active text-text-strong ring-1 ring-inset ring-border-active";

  return (
    <>
      <nav aria-label="Board tools"
        className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-xl border border-border bg-surface p-1 shadow-toolbar max-lg:fixed max-lg:inset-x-2 max-lg:bottom-2 max-lg:z-bottombar max-lg:justify-start [&_button:focus-visible]:outline-offset-[-2px]"
      >
        <TooltipProvider delayDuration={200}>
          <div data-toolbar-scroll className="flex min-w-0 items-center gap-0.5 overflow-x-auto overscroll-x-contain rounded-lg">
          {toolGroups.map((group, gIdx) => (
            <div key={gIdx} className="flex shrink-0 items-center gap-0.5">
              {group.map((tool) => {
                const Icon = tool.icon;
                const isActive = activeTool === tool.id;
                const locked = !canEdit && !READ_ONLY_TOOLS.has(tool.id);
                return (
                  <HintedTooltip key={tool.id} label={locked ? "View only — editing is disabled" : tool.label} hotkey={locked ? undefined : tool.hotkey}>
                    <button
                      onClick={() => setActiveTool(tool.id as ToolType)}
                      disabled={locked}
                      aria-disabled={locked}
                      aria-label={`${tool.label} (${tool.hotkey})`}
                      aria-pressed={isActive}
                      className={`${iconBtn} ${isActive ? activeBtn : inactiveBtn} ${locked ? "cursor-not-allowed text-text-muted hover:bg-transparent" : ""}`}
                    >
                      <Icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2} />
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
              disabled={!canEdit}
              aria-disabled={!canEdit}
              aria-label="Library, developer components" id="library-trigger"
              aria-haspopup="dialog"
              aria-expanded={libraryOpen}
              className={`${iconBtn} ${libraryOpen ? panelBtn : inactiveBtn} ${!canEdit ? "cursor-not-allowed text-text-muted" : ""}`}
            >
              <Component aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          </HintedTooltip>

          <HintedTooltip label="Tool settings" hotkey="⌘.">
            <button
              onClick={() => setToolSettingsOpen(!toolSettingsOpen)}
              disabled={!canEdit}
              aria-disabled={!canEdit}
              aria-label="Tool settings (Ctrl/Cmd+.)"
              id="tool-settings-trigger"
              aria-expanded={hasStyleControls && toolSettingsOpen}
              className={`${iconBtn} ${hasStyleControls && toolSettingsOpen ? panelBtn : inactiveBtn} ${!canEdit ? "cursor-not-allowed text-text-muted" : ""}`}
            >
              <SlidersHorizontal aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          </HintedTooltip>

          </div>

          {/* Keep the overflow menu visible while the tool strip scrolls. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button aria-label="More options" id="board-more-trigger" className={`${iconBtn} ${inactiveBtn}`}>
                <MoreHorizontal aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-label="Board options" align="end" sideOffset={8} collisionPadding={8} className="min-w-60">
              {/* Room info & share — visible fallback below lg where the
                  top-bar room pill and Live pill are hidden. */}
              {roomId && (
                <>
                  <div className="flex items-center justify-between px-3 py-1.5 text-xs text-text-muted lg:hidden">
                    <span className="truncate font-mono">{roomId}</span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" aria-hidden />
                      {peers.length}
                    </span>
                  </div>
                  <DropdownMenuItem onSelect={copyLink} className="lg:hidden">
                    <Link2 className="h-4 w-4" aria-hidden /> Copy invite link
                  </DropdownMenuItem>
                  <div className="px-3 py-1.5 text-xs text-text-muted lg:hidden">
                    Status: {status === "live" ? "Live" : status === "offline" ? "Reconnecting…" : "Connecting…"}
                  </div>
                  <DropdownMenuSeparator className="lg:hidden" />
                </>
              )}
              {/* Layers & selection (shared with context menu via lib/actions) */}
              <DropdownMenuItem disabled={!canEdit || !hasSelection} onSelect={() => layerAction("front")}>
                Bring to front <DropdownMenuShortcut>⌥]</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!canEdit || !hasSelection} onSelect={() => layerAction("back")}>
                Send to back <DropdownMenuShortcut>⌥[</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!canEdit || !hasSelection}
                onSelect={deleteSelection}
                tone="danger"
              >
                Delete selection <DropdownMenuShortcut>Del</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={handleResetView}>Reset view</DropdownMenuItem>
              <DropdownMenuItem onSelect={toggleTheme} className="flex justify-between">
                <span className="flex items-center gap-2">
                  {theme === "dark" ? <Sun aria-hidden="true" className="h-4 w-4" /> : <Moon aria-hidden="true" className="h-4 w-4" />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </span>
                <DropdownMenuShortcut>⇧⌘D</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onShowShortcuts?.()} className="flex justify-between">
                <span className="flex items-center gap-2">
                  <Keyboard aria-hidden="true" className="h-4 w-4" /> Keyboard shortcuts
                </span>
                <DropdownMenuShortcut>?</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!canEdit}
                onSelect={() => setClearOpen(true)}
                tone="danger"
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
                tone="danger"
              >
                Leave room…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

        </TooltipProvider>
      </nav>

      {/* Per-tool hint: fixed pill centered below the toolbar, never
          colliding with tooltips (hidden while one is open; md+ only). */}
      <HintLine />

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent fallbackFocusId="board-more-trigger" className="max-w-sm">
          <DialogTitle>Clear canvas?</DialogTitle>
          <DialogDescription>Remove all elements from this shared board. You can undo this action.</DialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setClearOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={!canEdit} onClick={() => {
              clearElements();
              setClearOpen(false);
            }}>Clear canvas</Button>
          </div>
        </DialogContent>
      </Dialog>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </>
  );
}

/** Per-tool hint, fixed-positioned under the top bar (md+ only). */
function HintLine() {
  const activeTool = useUIStore((s) => s.activeTool);
  const canEdit = useRoomStore((s) => s.canEdit);

  let hint = "";
  if (!canEdit) {
    hint = "View only — the owner has given you viewer access. You can still export and copy the link.";
  } else switch (activeTool) {
    case "select": hint = "Click to select · drag to multi-select · double-click a shape to label it"; break;
    case "rectangle":
    case "ellipse":
    case "diamond":
      hint = `Drag to draw a ${activeTool} · hold Shift for a perfect ${activeTool === "rectangle" ? "square" : activeTool === "ellipse" ? "circle" : "rhombus"} · hold Alt to draw from the center`; break;
    case "text": hint = "Click a shape to label it · Click the canvas to add text · Esc to finish"; break;
    case "line":
    case "arrow":
      hint = "Drag to draw · hold Shift to snap to angles · drag onto a shape to bind"; break;
    case "pencil": hint = "Drag to draw freely · release to finish"; break;
    case "eraser": hint = "Drag over elements to erase them"; break;
    case "hand": hint = "Drag to pan · or hold Space with any tool · scroll to pan, ⌘scroll to zoom"; break;
    case "image": hint = "Click to place an image, or drag & drop / paste a file onto the canvas"; break;
    case "library": hint = "Drag to size the shape (Shift = square, Alt = from center) · Esc cancels"; break;
    default: hint = "";
  }

  if (!hint) return null;

  return (
    <>
    <div role="status" aria-live="polite" className="sr-only">{hint}</div>
    <div
      aria-hidden="true"
      className="board-tool-hint pointer-events-none fixed left-1/2 top-16 z-panel hidden -translate-x-1/2 lg:block"
    >
      <div className="max-w-[min(90vw,44rem)] truncate rounded-full bg-surface/80 px-3 py-1 text-[11px] font-medium tracking-wide text-text-muted shadow-toolbar backdrop-blur-sm">
        {hint}
      </div>
    </div>
    </>
  );
}
