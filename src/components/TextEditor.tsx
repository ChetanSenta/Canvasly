"use client";

import { useEffect, useRef, useState } from "react";

interface TextEditorProps {
  x: number;
  y: number;
  width: number;
  height: number;
  value: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  align: "left" | "center" | "right";
  rotation: number;
  zoom: number;
  panOffset: { x: number; y: number };
  onChange: (text: string) => void;
  onBlur: () => void;
}

export default function TextEditor({
  x,
  y,
  width,
  height,
  value,
  fontSize,
  fontFamily,
  color,
  align,
  rotation,
  zoom,
  panOffset,
  onChange,
  onBlur,
}: TextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(value);

  // Calculate screen position from world position
  const screenX = x * zoom + panOffset.x;
  const screenY = y * zoom + panOffset.y;
  const scaledWidth = width * zoom;
  const scaledHeight = height * zoom;
  const scaledFontSize = fontSize * zoom;

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    onChange(e.target.value);
  };

  const handleBlur = () => {
    onBlur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Stop event propagation to prevent canvas shortcuts
    e.stopPropagation();

    // Close editor on Escape
    if (e.key === "Escape") {
      e.preventDefault();
      onBlur();
    }

    // Close editor on Ctrl+Enter or Cmd+Enter
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      onBlur();
    }
  };

  return (
    <div
      style={{
        position: "absolute",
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
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        style={{
          position: "absolute",
          left: `${screenX}px`,
          top: `${screenY}px`,
          width: `${scaledWidth}px`,
          height: `${scaledHeight}px`,
          fontSize: `${scaledFontSize}px`,
          fontFamily: fontFamily,
          color: color,
          textAlign: align,
          border: "2px solid #0066FF",
          outline: "none",
          padding: "4px",
          resize: "none",
          background: "white",
          borderRadius: "4px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
          overflow: "hidden",
          transform: `rotate(${rotation}deg)`,
          transformOrigin: "top left",
          pointerEvents: "auto",
        }}
      />
    </div>
  );
}
