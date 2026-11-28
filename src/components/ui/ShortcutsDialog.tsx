"use client";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

const SECTIONS: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: "Tools",
    items: [
      ["V", "Select"],
      ["H", "Hand (pan)"],
      ["R / D / O", "Rectangle / Diamond / Ellipse"],
      ["A / L", "Arrow / Line"],
      ["P / E", "Pencil / Eraser"],
      ["T / I", "Text / Image"],
      ["Space (hold)", "Pan with any tool"],
    ],
  },
  {
    title: "View",
    items: [
      ["?", "This help"],
      ["⌘scroll", "Zoom around cursor"],
      ["⇧S / ⇧D", "Shapes / Diagrams library"],
      ["⌘.", "Toggle tool settings"],
    ],
  },
  {
    title: "Edit",
    items: [
      ["⌘Z / ⇧⌘Z", "Undo / Redo"],
      ["⌘C / ⌘V / ⌘D", "Copy / Paste / Duplicate"],
      ["⌘A", "Select all"],
      ["⌘G / ⇧⌘G", "Group / Ungroup"],
      ["Del", "Delete selection"],
      ["[ / ]", "Send backward / Bring forward"],
      ["⌥[ / ⌥]", "Send to back / Bring to front"],
      ["Alt + arrows", "Select next or previous element"],
      ["Arrows", "Select or nudge (Shift = 10px)"],
      ["Enter", "Edit label or place active tool"],
      ["Esc", "Deselect / cancel"],
    ],
  },
  {
    title: "Board",
    items: [
      ["⇧⌘D", "Toggle dark mode"],
      ["Right-click", "Context menu"],
      ["Drop / ⌘V", "Paste an image"],
    ],
  },
];

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="whitespace-nowrap rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-text-muted">
      {children}
    </kbd>
  );
}

/** Keyboard shortcuts help (opened with "?" or from the More menu). */
export function ShortcutsDialog({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent fallbackFocusId="board-more-trigger" className="max-h-[85vh] max-w-2xl overflow-y-auto gap-5" aria-describedby="shortcuts-desc">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription id="shortcuts-desc">
            Everything you can do without leaving the keyboard.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 sm:grid-cols-2">
          {SECTIONS.map((section) => (
            <section key={section.title} className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                {section.title}
              </h2>
              <dl className="space-y-1.5">
                {section.items.map(([keys, label]) => (
                  <div key={label} className="flex items-center justify-between gap-3 text-sm">
                    <dt className="text-text">{label}</dt>
                    <dd><Kbd>{keys}</Kbd></dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
