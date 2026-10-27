"use client";

import { useEffect, useRef } from "react";
import { TEXT_LINE_HEIGHT } from "@/lib/render";

interface TextEditorProps {
  text: string;
  /** Insertion point in world coords (top-left of the text). */
  world: { x: number; y: number };
  /** Current measured bbox in world units (may be 0 for an empty draft). */
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  /** Horizontal text alignment inside the overlay (shapes center their label). */
  align?: "left" | "center";
  viewport: { x: number; y: number; zoom: number };
  onChange: (text: string) => void;
  onCommit: () => void;
}

/**
 * Transparent textarea overlay that sits exactly on top of a text element
 * while it's being edited (the Konva node is hidden during editing to avoid
 * double rendering). Esc / Ctrl+Enter / blur commits; empty text is dropped
 * by the commit path in CanvasStage.
 */
export function TextEditor({
  text,
  world,
  width,
  height,
  fontSize,
  fontFamily,
  color,
  align = "left",
  viewport,
  onChange,
  onCommit,
}: TextEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const { zoom } = viewport;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []); // mount only — parent keys this component by element id

  const scale = fontSize * zoom;
  return (
    <textarea
      ref={ref}
      value={text}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.key === "Escape" || ((e.ctrlKey || e.metaKey) && e.key === "Enter")) {
          e.preventDefault();
          e.stopPropagation();
          onCommit();
        }
      }}
      wrap="off"
      spellCheck={false}
      aria-label="Text editor"
      style={{
        position: "absolute",
        left: viewport.x + world.x * zoom,
        top: viewport.y + world.y * zoom,
        // Small buffers keep the caret and descenders from clipping.
        width: Math.max(width * zoom, scale) + 12,
        height: Math.max(height * zoom, scale * TEXT_LINE_HEIGHT) + 4,
        font: `${scale}px/${TEXT_LINE_HEIGHT} ${fontFamily}`,
        color,
        textAlign: align,
        background: "transparent",
        border: "none",
        outline: "none",
        resize: "none",
        padding: 0,
        margin: 0,
        overflow: "hidden",
        whiteSpace: "pre",
        zIndex: 30,
      }}
    />
  );
}
