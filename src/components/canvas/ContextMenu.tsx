"use client";

import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRoomStore } from "@/lib/store/roomStore";
import {
  deleteSelection,
  copySelection,
  pasteSelection,
  hasCopiedElements,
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
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restoreFocus: () => void;
}

interface MenuItem {
  label: string;
  shortcut?: string;
  action: () => void;
  disabled?: boolean;
  danger?: boolean;
  readOnly?: boolean;
}

/**
 * Right-click menu. Mirrors the toolbar More menu actions (layers,
 * duplicate/copy/paste, delete) so both paths stay in sync via lib/actions.
 */
export function ContextMenu({ x, y, open, onOpenChange, restoreFocus }: ContextMenuProps) {
  const canEdit = useRoomStore((s) => s.canEdit);
  const selectedIds = useUIStore((s) => s.selectedIds);
  const elements = useElementStore((s) => s.elements);
  const selectedEls = elements.filter((el) => selectedIds.includes(el.id));
  const hasSelection = selectedEls.length > 0;
  const canDelete = selectedEls.some((element) => !element.locked);
  const canGroup = selectedEls.length >= 2;
  const canUngroup = hasGroupedElements(selectedEls);
  const locked = isSelectionLocked();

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
    { label: "Copy", shortcut: "⌘C", action: copySelection, disabled: !hasSelection, readOnly: true },
    { label: "Paste", shortcut: "⌘V", action: pasteSelection, disabled: !hasCopiedElements() },
    { label: "Duplicate", shortcut: "⌘D", action: duplicateSelection, disabled: !hasSelection },
    { label: "Delete", shortcut: "Del", action: deleteSelection, disabled: !canDelete, danger: true },
  ];

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild tabIndex={-1} aria-hidden="true">
        <button type="button" className="pointer-events-none fixed h-px w-px opacity-0" style={{ left: x, top: y }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        aria-label="Canvas actions"
        align="start"
        sideOffset={0}
        collisionPadding={8}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
        className="flex w-52 flex-col"
      >
        {items.map((item, index) => item.label === "─" ? (
          <DropdownMenuSeparator key={index} />
        ) : (
          <DropdownMenuItem
            key={item.label}
            disabled={item.disabled || (!canEdit && !item.readOnly)}
            onSelect={item.action}
            tone={item.danger ? "danger" : undefined}
          >
            <span>{item.label}</span>
            {item.shortcut && <DropdownMenuShortcut>{item.shortcut}</DropdownMenuShortcut>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
