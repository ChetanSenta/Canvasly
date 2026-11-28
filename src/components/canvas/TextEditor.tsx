"use client";

import { useEffect, useRef, type CSSProperties } from "react";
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
  shapeLabel?: boolean;
  labelRotation?: { degrees: number; pivot: { x: number; y: number } };
  labelLineHeight?: number;
  viewport: { x: number; y: number; zoom: number };
  onChange: (text: string) => void;
  onCommit: () => void;
  onKeyboardCommit: () => void;
}

/**
 * Transparent textarea overlay that sits exactly on top of a text element
 * while it's being edited. Shape labels use canvas rendering while the
 * textarea supplies native input and the caret. Esc / Ctrl+Enter / blur commits; empty text is dropped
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
  shapeLabel = false,
  labelRotation,
  labelLineHeight,
  viewport,
  onChange,
  onCommit,
  onKeyboardCommit,
}: TextEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const { zoom } = viewport;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    if (shapeLabel) el.select();
    else el.setSelectionRange(el.value.length, el.value.length);
  }, [shapeLabel]);

  const scale = fontSize * zoom;
  const lineHeight = shapeLabel ? (labelLineHeight ?? fontSize * 1.3) * zoom : scale * TEXT_LINE_HEIGHT;
  const emptyLabel = shapeLabel && !text;
  const heightAtZoom = height * zoom;
  const editorHeight = emptyLabel ? Math.max(heightAtZoom, lineHeight) : heightAtZoom;
  const editorTop = world.y * zoom - (editorHeight - heightAtZoom) / 2;
  const paddingX = shapeLabel ? 0 : 6;
  const paddingY = shapeLabel ? 0 : 3;
  return (
    <textarea
      ref={ref}
      value={text}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
        if (e.key === "Escape" || ((e.ctrlKey || e.metaKey) && e.key === "Enter")) {
          e.preventDefault();
          e.stopPropagation();
          onCommit();
          onKeyboardCommit();
        }
      }}
      className={shapeLabel ? "canvas-label-editor" : "canvas-text-editor"}
      placeholder={shapeLabel ? "Type to label" : "Type text…"}
      rows={shapeLabel ? 1 : undefined}
      wrap={shapeLabel ? "soft" : "off"}
      spellCheck={false}
      aria-label="Text editor"
      style={{
        position: "absolute",
        left: viewport.x + world.x * zoom - paddingX,
        top: viewport.y + editorTop - paddingY,
        transform: labelRotation?.degrees ? `rotate(${labelRotation.degrees}deg)` : undefined,
        transformOrigin: labelRotation
          ? `${(labelRotation.pivot.x - world.x) * zoom}px ${labelRotation.pivot.y * zoom - editorTop}px`
          : undefined,
        // Small buffers keep the caret and descenders from clipping.
        width: shapeLabel ? width * zoom : Math.max(width * zoom + 6, text ? scale : scale * 6) + 2 * paddingX,
        height: shapeLabel ? editorHeight : Math.max(heightAtZoom, lineHeight) + 2 * paddingY + 1,
        font: `${scale}px/${lineHeight}px ${fontFamily}`,
        color: shapeLabel ? "transparent" : color,
        "--label-ink": color,
        textAlign: align,
        background: shapeLabel ? "transparent" : undefined,
        border: "none",
        outline: shapeLabel ? "none" : undefined,
        caretColor: shapeLabel ? color : undefined,
        resize: "none",
        padding: `${paddingY}px ${paddingX}px`,
        margin: 0,
        overflow: "hidden",
        whiteSpace: shapeLabel ? "pre-wrap" : "pre",
        overflowWrap: shapeLabel ? "anywhere" : undefined,
        wordBreak: shapeLabel ? "break-word" : undefined,
        textIndent: 0,
        zIndex: 30,
      } as CSSProperties}
    />
  );
}
