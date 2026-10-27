"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Circle, Command, Copy, Download, Eraser, Image as ImageIcon, LayoutGrid,
  Lightbulb, Minus, Moon, MousePointer2, MoveRight, Pencil, Redo2, RotateCcw,
  Sparkles, Square, Sun, Trash2, Type, Undo2, Users, WandSparkles, X, Hand,
  Diamond, Keyboard,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useUIStore, type ToolType } from "@/lib/store/uiStore";
import { useElementStore } from "@/lib/store/elementStore";
import { useThemeStore } from "@/lib/store/themeStore";
import { useRoomStore } from "@/lib/store/roomStore";
import { undo, redo } from "@/lib/collab/undo";
import { deleteSelection, layerAction, copySelection } from "@/lib/actions";
import { toast } from "@/lib/store/toastStore";
import { useRouter } from "next/navigation";

interface Command {
  id: string;
  label: string;
  group: string;
  icon: typeof Command;
  hint?: string;
  run: () => void;
}

export function CommandPalette({ open, onOpenChange, onShowShortcuts }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShowShortcuts?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const roomId = useRoomStore((s) => s.roomId);

  const commands = useMemo<Command[]>(() => {
    const ui = () => useUIStore.getState();
    const setTool = (tool: ToolType, label: string) => () => {
      ui().setActiveTool(tool);
      toast(`${label} tool`);
    };
    const share = async () => {
      if (!roomId) return;
      try {
        await navigator.clipboard.writeText(`${window.location.origin}/r/${roomId}`);
        toast("Link copied — invite someone to this board", "success");
      } catch {
        toast("Couldn't copy the link — clipboard is unavailable", "error");
      }
    };
    return [
      { id: "tool-select", label: "Select tool", group: "Tools", icon: MousePointer2, hint: "V", run: setTool("select", "Select") },
      { id: "tool-hand", label: "Hand tool (pan)", group: "Tools", icon: Hand, hint: "H", run: setTool("hand", "Hand") },
      { id: "tool-rect", label: "Rectangle", group: "Tools", icon: Square, hint: "R", run: setTool("rectangle", "Rectangle") },
      { id: "tool-diamond", label: "Diamond", group: "Tools", icon: Diamond, hint: "D", run: setTool("diamond", "Diamond") },
      { id: "tool-ellipse", label: "Ellipse", group: "Tools", icon: Circle, hint: "O", run: setTool("ellipse", "Ellipse") },
      { id: "tool-arrow", label: "Arrow", group: "Tools", icon: MoveRight, hint: "A", run: setTool("arrow", "Arrow") },
      { id: "tool-line", label: "Line", group: "Tools", icon: Minus, hint: "L", run: setTool("line", "Line") },
      { id: "tool-pencil", label: "Pencil", group: "Tools", icon: Pencil, hint: "P", run: setTool("pencil", "Pencil") },
      { id: "tool-eraser", label: "Eraser", group: "Tools", icon: Eraser, hint: "E", run: setTool("eraser", "Eraser") },
      { id: "tool-text", label: "Text", group: "Tools", icon: Type, hint: "T", run: setTool("text", "Text") },
      { id: "tool-image", label: "Image", group: "Tools", icon: ImageIcon, hint: "I", run: setTool("image", "Image") },
      { id: "tool-laser", label: "Laser pointer", group: "Tools", icon: WandSparkles, hint: "K", run: setTool("laser", "Laser") },

      { id: "act-undo", label: "Undo", group: "Actions", icon: Undo2, hint: "⌘Z", run: undo },
      { id: "act-redo", label: "Redo", group: "Actions", icon: Redo2, hint: "⇧⌘Z", run: redo },
      { id: "act-copy", label: "Copy selection", group: "Actions", icon: Copy, hint: "⌘C", run: copySelection },
      { id: "act-delete", label: "Delete selection", group: "Actions", icon: Trash2, hint: "Del", run: deleteSelection },
      { id: "act-front", label: "Bring to front", group: "Actions", icon: LayoutGrid, run: () => layerAction("front") },
      { id: "act-back", label: "Send to back", group: "Actions", icon: LayoutGrid, run: () => layerAction("back") },
      { id: "act-reset", label: "Reset view (100%)", group: "Actions", icon: RotateCcw, hint: "⌘0", run: () => ui().setViewport({ x: 0, y: 0, zoom: 1 }) },
      { id: "act-clear", label: "Clear canvas", group: "Actions", icon: Trash2, run: () => { useElementStore.getState().clear(); toast("Canvas cleared"); } },

      { id: "view-theme", label: "Toggle dark mode", group: "View", icon: useThemeStore.getState().theme === "dark" ? Sun : Moon, hint: "⇧⌘D", run: () => useThemeStore.getState().toggle() },
      { id: "view-library", label: "Open shapes library", group: "View", icon: LayoutGrid, hint: "⇧S", run: () => ui().setLibraryPanel({ open: true, tab: "shapes" }) },
      { id: "view-diagrams", label: "Open diagrams library", group: "View", icon: Sparkles, hint: "⇧D", run: () => ui().setLibraryPanel({ open: true, tab: "diagrams" }) },
      { id: "view-settings", label: "Toggle tool settings panel", group: "View", icon: Lightbulb, hint: "⌘.", run: () => ui().setToolSettingsOpen(!ui().toolSettingsOpen) },
      { id: "view-shortcuts", label: "Keyboard shortcuts", group: "View", icon: Keyboard, hint: "?", run: () => onShowShortcuts?.() },

      { id: "room-share", label: "Copy invite link", group: "Room", icon: Users, run: () => void share() },
      { id: "room-export", label: "Export board…", group: "Room", icon: Download, run: () => window.dispatchEvent(new CustomEvent("live-board:open-export")) },
      { id: "room-leave", label: "Leave room", group: "Room", icon: X, run: () => roomId && router.push("/") },
    ];
  }, [roomId, router, onShowShortcuts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
  }, [commands, query]);

  // Reset the query when the palette opens (handled in onOpen below).
  const onOpen = (o: boolean) => {
    if (o) {
      setQuery("");
      setActive(0);
    }
    onOpenChange(o);
  };

  // Keep the active row in view while arrowing.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const runCommand = (cmd: Command) => {
    onOpenChange(false);
    cmd.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const cmd = filtered[active];
      if (cmd) runCommand(cmd);
    }
  };

  let lastGroup = "";

  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogContent className="top-[20%] max-w-lg translate-y-0 gap-0 overflow-hidden p-0" aria-describedby="palette-desc">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <p id="palette-desc" className="sr-only">Search and run board commands.</p>
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Command className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Type a command…"
            aria-label="Search commands"
            className="h-12 w-full bg-transparent text-sm text-text-strong outline-none placeholder:text-text-muted"
          />
        </div>
        <div ref={listRef} role="listbox" aria-label="Commands" className="max-h-[50vh] overflow-y-auto p-2">
          {filtered.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-text-muted">No commands match.</p>
          )}
          {filtered.map((cmd, idx) => {
            const showGroup = cmd.group !== lastGroup;
            lastGroup = cmd.group;
            const Icon = cmd.icon;
            return (
              <div key={cmd.id}>
                {showGroup && (
                  <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                    {cmd.group}
                  </p>
                )}
                <button
                  role="option"
                  aria-selected={idx === active}
                  data-idx={idx}
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => runCommand(cmd)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    idx === active ? "bg-surface-2 text-text-strong" : "text-text"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
                  <span className="flex-1 truncate">{cmd.label}</span>
                  {cmd.hint && (
                    <kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-text-muted">
                      {cmd.hint}
                    </kbd>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
