"use client";

import { useEffect, useRef } from "react";

interface TextEditorOverlayProps {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  textAlign: "left" | "center" | "right";
  zoom: number;
  scrollX: number;
  scrollY: number;
  onChange: (text: string) => void;
  onBlur: () => void;
}

export default function TextEditorOverlay({
  x,
  y,
  width,
  height,
  text,
  fontSize,
  fontFamily,
  textAlign,
  zoom,
  scrollX,
  scrollY,
  onChange,
  onBlur,
}: TextEditorOverlayProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Convert world coordinates to screen coordinates
  const screenX = x * zoom + scrollX;
  const screenY = y * zoom + scrollY;
  const scaledWidth = width * zoom;
  const scaledHeight = height * zoom;
  const scaledFontSize = fontSize * zoom;

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Stop propagation to prevent canvas shortcuts
    e.stopPropagation();

    // Escape to finish editing
    if (e.key === "Escape") {
      e.preventDefault();
      onBlur();
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        pointerEvents: "none",
        width: "100%",
        height: "100%",
        zIndex: 1000,
      }}
    >
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        onKeyDown={handleKeyDown}
        style={{
          position: "absolute",
          left: `${screenX}px`,
          top: `${screenY}px`,
          width: `${scaledWidth}px`,
          minHeight: `${scaledHeight}px`,
          fontSize: `${scaledFontSize}px`,
          fontFamily: fontFamily,
          textAlign: textAlign,
          border: "2px solid #0066FF",
          outline: "none",
          padding: "4px",
          resize: "none",
          background: "rgba(255, 255, 255, 0.95)",
          color: "#000",
          pointerEvents: "auto",
          overflow: "hidden",
        }}
      />
    </div>
  );
}
