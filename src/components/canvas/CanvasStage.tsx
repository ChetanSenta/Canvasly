"use client";

import { useEffect, useRef, useState } from "react";
import { Stage, Layer } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useUIStore } from "@/lib/store/uiStore";

export function CanvasStage() {
  const activeTool = useUIStore(s => s.activeTool);
  const viewport = useUIStore(s => s.viewport);
  const setViewport = useUIStore(s => s.setViewport);

  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };
    window.addEventListener("resize", updateSize);
    updateSize();
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Keyboard listeners for Spacebar panning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space" && !e.repeat) setIsSpacePressed(true);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePressed(false);
        setIsPanning(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Wheel zoom/pan
  const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;

    if (e.evt.ctrlKey || e.evt.metaKey) {
      // Zoom
      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const scaleBy = 1.05;
      const oldScale = viewport.zoom;
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const newScale = direction > 0 ? Math.min(oldScale * scaleBy, 4) : Math.max(oldScale / scaleBy, 0.1);

      const mousePointTo = {
        x: (pointer.x - viewport.x) / oldScale,
        y: (pointer.y - viewport.y) / oldScale,
      };

      const newPos = {
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      };

      setViewport({ ...newPos, zoom: newScale });
    } else {
      // Pan
      setViewport({
        x: viewport.x - e.evt.deltaX,
        y: viewport.y - e.evt.deltaY,
      });
    }
  };

  // Drag handlers for Hand Tool or Spacebar
  const isHandMode = activeTool === "hand" || isSpacePressed;

  const handlePointerDown = (e: KonvaEventObject<MouseEvent>) => {
    if (isHandMode || e.evt.button === 1 /* middle click */) {
      setIsPanning(true);
      const stage = e.target.getStage();
      if (stage) stage.container().style.cursor = "grabbing";
    }
  };

  const handlePointerMove = (e: KonvaEventObject<MouseEvent>) => {
    if (!isPanning) return;
    setViewport({
      x: viewport.x + e.evt.movementX,
      y: viewport.y + e.evt.movementY,
    });
  };

  const handlePointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      const stage = containerRef.current?.querySelector("canvas")?.parentElement;
      if (stage) stage.style.cursor = isHandMode ? "grab" : "crosshair";
    }
  };

  // Create dot grid CSS
  // Need to offset background position so dots follow panning
  // The spacing of dots scales with zoom.
  const baseSpacing = 20;
  const spacing = baseSpacing * viewport.zoom;
  // Compute standard background position to remain fixed on world geometry
  // Modulo spacing to prevent giant pixel shifts if coordinates grow large
  const bgPosX = viewport.x % spacing;
  const bgPosY = viewport.y % spacing;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 bg-canvas overflow-hidden"
      style={{
        cursor: isHandMode ? (isPanning ? "grabbing" : "grab") : "crosshair",
        backgroundSize: `${spacing}px ${spacing}px`,
        backgroundImage: `radial-gradient(circle at 1px 1px, var(--color-grid) 1px, transparent 0)`,
        backgroundPosition: `${bgPosX}px ${bgPosY}px`,
      }}
    >
      <Stage
        width={dimensions.width}
        height={dimensions.height}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.zoom}
        scaleY={viewport.zoom}
      >
        <Layer>
          {/* Elements will go here */}
        </Layer>

        {/* Helper layer for selection UI etc. */}
        <Layer>
        </Layer>
      </Stage>
    </div>
  );
}
