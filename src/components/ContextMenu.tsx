"use client";

import { useEffect, useRef } from "react";
import {
  Copy,
  Clipboard,
  Trash2,
  ArrowUpToLine,
  ArrowDownToLine,
  ArrowUp,
  ArrowDown,
  Lock,
  Unlock,
} from "lucide-react";

interface ContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  hasSelection: boolean;
  hasClipboard: boolean;
}

export default function ContextMenu({
  x,
  y,
  onClose,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onBringToFront,
  onSendToBack,
  onBringForward,
  onSendBackward,
  hasSelection,
  hasClipboard,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  const MenuItem = ({
    icon: Icon,
    label,
    shortcut,
    onClick,
    disabled = false,
  }: {
    icon: any;
    label: string;
    shortcut?: string;
    onClick: () => void;
    disabled?: boolean;
  }) => (
    <button
      onClick={() => {
        if (!disabled) {
          onClick();
          onClose();
        }
      }}
      disabled={disabled}
      className={`w-full flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
        disabled
          ? "text-neutral-400 cursor-not-allowed"
          : "text-neutral-700 hover:bg-neutral-100"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span className="flex-1 text-left">{label}</span>
      {shortcut && <span className="text-xs text-neutral-400">{shortcut}</span>}
    </button>
  );

  const Divider = () => <div className="h-px bg-neutral-200 my-1" />;

  return (
    <div
      ref={menuRef}
      style={{
        position: "fixed",
        left: `${x}px`,
        top: `${y}px`,
        zIndex: 10000,
      }}
      className="bg-white rounded-lg shadow-lg border border-neutral-200 py-1 min-w-[200px]"
    >
      <MenuItem
        icon={Copy}
        label="Copy"
        shortcut="⌘C"
        onClick={onCopy}
        disabled={!hasSelection}
      />
      <MenuItem
        icon={Clipboard}
        label="Paste"
        shortcut="⌘V"
        onClick={onPaste}
        disabled={!hasClipboard}
      />
      <MenuItem
        icon={Copy}
        label="Duplicate"
        shortcut="⌘D"
        onClick={onDuplicate}
        disabled={!hasSelection}
      />

      <Divider />

      <MenuItem
        icon={ArrowUpToLine}
        label="Bring to Front"
        shortcut="⌘]"
        onClick={onBringToFront}
        disabled={!hasSelection}
      />
      <MenuItem
        icon={ArrowUp}
        label="Bring Forward"
        onClick={onBringForward}
        disabled={!hasSelection}
      />
      <MenuItem
        icon={ArrowDown}
        label="Send Backward"
        onClick={onSendBackward}
        disabled={!hasSelection}
      />
      <MenuItem
        icon={ArrowDownToLine}
        label="Send to Back"
        shortcut="⌘["
        onClick={onSendToBack}
        disabled={!hasSelection}
      />

      <Divider />

      <MenuItem
        icon={Trash2}
        label="Delete"
        shortcut="⌫"
        onClick={onDelete}
        disabled={!hasSelection}
      />
    </div>
  );
}
