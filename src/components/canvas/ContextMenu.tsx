"use client";

import { useEffect, useRef } from "react";
import {
  deleteSelection,
  copySelection,
  pasteSelection,
  duplicateSelection,
  layerAction,
  groupSelection,
  ungroupSelection,
  toggleLockSelection,
  isSelectionLocked,
} from "@/lib/actions";
import { hasGroupedElements } from "@/lib/groups";
import { useUIStore } from "@/lib/store/uiStore";
import { useElementStore } from "@/lib/store/elementStore";

interface ContextMenuProps {
  /** Screen-space position to open at. */
  x: number;
  y: number;
  onClose: () => void;
}

interface MenuItem {
  label: string;
  shortcut?: string;
  action: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/**
 * Right-click menu. Mirrors the toolbar More menu actions (layers,
 * duplicate/copy/paste, delete) so both paths stay in sync via lib/actions.
 */
export function ContextMenu({ x, y, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const hasSelection = useUIStore((s) => s.selectedIds.length > 0);
  const selectedIds = useUIStore((s) => s.selectedIds);
  const elements = useElementStore((s) => s.elements);
  const selectedEls = elements.filter((el) => selectedIds.includes(el.id));
  const canGroup = selectedEls.length >= 2;
  const canUngroup = hasGroupedElements(selectedEls);
  const locked = isSelectionLocked();

  // Close on any click (capture, so menu clicks run first) or Escape.
  useEffect(() => {
    const handleDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", handleDown, true);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleDown, true);
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  const items: MenuItem[] = [
    { label: "Bring to front", shortcut: "⌥]", action: () => layerAction("front"), disabled: !hasSelection },
    { label: "Bring forward", shortcut: "]", action: () => layerAction("forward"), disabled: !hasSelection },
    { label: "Send backward", shortcut: "[", action: () => layerAction("backward"), disabled: !hasSelection },
    { label: "Send to back", shortcut: "⌥[", action: () => layerAction("back"), disabled: !hasSelection },
    { label: "─", action: () => {} },
    { label: locked ? "Unlock" : "Lock", action: toggleLockSelection, disabled: !hasSelection },
    { label: "Group selection", shortcut: "⌘G", action: groupSelection, disabled: !canGroup },
    { label: "Ungroup", shortcut: "⇧⌘G", action: ungroupSelection, disabled: !canUngroup },
    { label: "─", action: () => {} },
    { label: "Copy", shortcut: "⌘C", action: copySelection, disabled: !hasSelection },
    { label: "Paste", shortcut: "⌘V", action: pasteSelection },
    { label: "Duplicate", shortcut: "⌘D", action: duplicateSelection, disabled: !hasSelection },
    { label: "Delete", shortcut: "Del", action: deleteSelection, disabled: !hasSelection, danger: true },
  ];

  // Keep the menu on screen
  const style: React.CSSProperties = {
    left: Math.min(x, window.innerWidth - 220),
    top: Math.min(y, window.innerHeight - 300),
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Context menu"
      className="fixed z-menu w-52 rounded-2xl border border-border bg-surface p-1.5 text-sm shadow-menu"
      style={style}
    >
      {items.map((item, i) =>
        item.label === "─" ? (
          <div key={i} className="h-px bg-border my-1" />
        ) : (
          <button
            key={i}
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              item.action();
              onClose();
            }}
            className={`w-full flex justify-between items-center px-2.5 py-1.5 rounded-lg text-left transition-colors ${
              item.disabled
                ? "opacity-40 cursor-not-allowed text-text-muted"
                : item.danger
                  ? "text-danger hover:bg-danger/10 focus:bg-danger/10"
                  : "text-text hover:bg-surface-2 hover:text-text-strong focus:bg-surface-2"
            }`}
          >
            <span>{item.label}</span>
            {item.shortcut && (
              <span className="text-[11px] text-text-muted">{item.shortcut}</span>
            )}
          </button>
        )
      )}
    </div>
  );
}
