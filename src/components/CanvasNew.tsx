"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useCanvasStore, Element } from "@/lib/store/canvasStore.new";
import { setupCanvas, drawDotGrid, screenToWorld } from "@/lib/canvas";
import { renderElements, renderSelectionBox, renderResizeHandles } from "@/lib/renderer";
import { hitTestElement, getResizeHandle, isInRotateHandle } from "@/lib/hitTest";
import { nanoid } from "nanoid";
import TextEditorOverlay from "./TextEditorOverlay";

type InteractionMode = "none" | "drawing" | "moving" | "resizing" | "rotating" | "selecting" | "editing-text";

export default function Canvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const { viewport, setViewport, elements, activeTool, addElement, updateElement, selectedIds, selectElement, selectMultiple, clearSelection } = useCanvasStore();

  // Auto-save to localStorage
  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem("excalidraw-autosave", JSON.stringify({
        elements,
        viewport,
        timestamp: Date.now(),
      }));
    }, 2000);

    return () => clearTimeout(timer);
  }, [elements, viewport]);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("excalidraw-autosave");
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.elements && data.elements.length > 0) {
          const shouldLoad = window.confirm("Restore previous session?");
          if (shouldLoad) {
            useCanvasStore.getState().loadCanvas(data.elements);
            if (data.viewport) {
              setViewport(data.viewport);
            }
          }
        }
      } catch (e) {
        console.error("Failed to load autosave:", e);
      }
    }
  }, [setViewport]);

  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState(false);

  // Drawing state
  const [interactionMode, setInteractionMode] = useState<InteractionMode>("none");
  const [currentElement, setCurrentElement] = useState<Element | null>(null);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [shiftPressed, setShiftPressed] = useState(false);

  // Selection state
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [selectionBox, setSelectionBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [moveOffset, setMoveOffset] = useState<{ x: number; y: number } | null>(null);

  // Text editing state
  const [editingElementId, setEditingElementId] = useState<string | null>(null);

  // Handle window resize
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Setup canvas on dimension change
  useEffect(() => {
    if (!canvasRef.current || dimensions.width === 0) return;
    setupCanvas(canvasRef.current);
  }, [dimensions]);

  // Render loop
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = setupCanvas(canvas);

    function render() {
      if (!ctx || !canvas) return;

      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // White background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, dimensions.width, dimensions.height);

      // Draw dot grid
      drawDotGrid(ctx, viewport, dimensions.width, dimensions.height);

      // Draw elements
      renderElements(ctx, elements, viewport);

      // Draw current element being created
      if (currentElement) {
        renderElements(ctx, [currentElement], viewport);
      }

      // Draw selection box
      if (selectedIds.size > 0) {
        renderSelectionBox(ctx, elements, selectedIds, viewport);

        // Draw resize handles for single selection
        if (selectedIds.size === 1) {
          const selectedElement = elements.find((el) => selectedIds.has(el.id));
          if (selectedElement) {
            renderResizeHandles(ctx, selectedElement, viewport);
          }
        }
      }

      // Draw drag selection box
      if (selectionBox) {
        ctx.save();
        ctx.strokeStyle = "#0066FF";
        ctx.fillStyle = "rgba(0, 102, 255, 0.1)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.fillRect(selectionBox.x, selectionBox.y, selectionBox.width, selectionBox.height);
        ctx.strokeRect(selectionBox.x, selectionBox.y, selectionBox.width, selectionBox.height);
        ctx.restore();
      }
    }

    render();
  }, [viewport, dimensions, elements, currentElement, selectedIds, selectionBox]);

  // Handle zoom with ctrl+wheel
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();

      if (e.ctrlKey || e.metaKey) {
        // Zoom around cursor
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Get world point under mouse before zoom
        const worldBefore = screenToWorld(mouseX, mouseY, viewport);

        // Calculate new zoom
        const delta = -e.deltaY;
        const scaleBy = 1.05;
        const newZoom = delta > 0
          ? Math.min(viewport.zoom * scaleBy, 5)
          : Math.max(viewport.zoom / scaleBy, 0.1);

        // Calculate new scroll to keep world point under mouse
        const newScrollX = mouseX - worldBefore.x * newZoom;
        const newScrollY = mouseY - worldBefore.y * newZoom;

        setViewport({
          zoom: newZoom,
          scrollX: newScrollX,
          scrollY: newScrollY,
        });
      } else {
        // Pan with scroll
        setViewport({
          scrollX: viewport.scrollX - e.deltaX,
          scrollY: viewport.scrollY - e.deltaY,
        });
      }
    },
    [viewport, setViewport]
  );

  // Handle space key for panning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle shortcuts in input fields
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setSpacePressed(true);
      }

      if (e.key === "Shift") {
        setShiftPressed(true);
      }

      // Tool shortcuts
      const { setActiveTool, deleteElements, selectedIds: currentSelection, elements: currentElements, addElement } = useCanvasStore.getState();

      if (e.key === "v" || e.key === "V") setActiveTool("select");
      if (e.key === "r" || e.key === "R") setActiveTool("rectangle");
      if (e.key === "o" || e.key === "O") setActiveTool("ellipse");
      if (e.key === "l" || e.key === "L") setActiveTool("line");
      if (e.key === "a" || e.key === "A") setActiveTool("arrow");
      if (e.key === "t" || e.key === "T") setActiveTool("text");
      if (e.key === "n" || e.key === "N") setActiveTool("note");
      if (e.key === "p" || e.key === "P") setActiveTool("freedraw");
      if (e.key === "Escape") setActiveTool("select");

      // Delete
      if (e.key === "Delete" || e.key === "Backspace") {
        if (currentSelection.size > 0) {
          e.preventDefault();
          deleteElements(Array.from(currentSelection));
        }
      }

      // Copy
      if ((e.ctrlKey || e.metaKey) && e.key === "c") {
        if (currentSelection.size > 0) {
          const selectedElements = currentElements.filter((el) => currentSelection.has(el.id));
          localStorage.setItem("clipboard", JSON.stringify(selectedElements));
        }
      }

      // Paste
      if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        const clipboard = localStorage.getItem("clipboard");
        if (clipboard) {
          const elements = JSON.parse(clipboard);
          elements.forEach((el: Element) => {
            addElement({
              ...el,
              id: nanoid(),
              x: el.x + 20,
              y: el.y + 20,
            });
          });
        }
      }

      // Duplicate
      if ((e.ctrlKey || e.metaKey) && e.key === "d") {
        e.preventDefault();
        if (currentSelection.size > 0) {
          useCanvasStore.getState().saveToHistory();
          const selectedElements = currentElements.filter((el) => currentSelection.has(el.id));
          selectedElements.forEach((el) => {
            addElement({
              ...el,
              id: nanoid(),
              x: el.x + 20,
              y: el.y + 20,
            });
          });
        }
      }

      // Select all
      if ((e.ctrlKey || e.metaKey) && e.key === "a") {
        e.preventDefault();
        useCanvasStore.getState().selectMultiple(currentElements.map((el) => el.id));
      }

      // Undo
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        useCanvasStore.getState().undo();
      }

      // Redo
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        useCanvasStore.getState().redo();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(false);
        setIsPanning(false);
      }
      if (e.key === "Shift") {
        setShiftPressed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Handle mouse events
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!canvasRef.current) return;

      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const worldPos = screenToWorld(screenX, screenY, viewport);

      // Pan mode
      if (spacePressed || e.button === 1) {
        e.preventDefault();
        setIsPanning(true);
        setPanStart({ x: e.clientX, y: e.clientY });
        return;
      }

      // Select mode
      if (activeTool === "select" && e.button === 0) {
        // Check for resize handle on selected element
        if (selectedIds.size === 1) {
          const selectedElement = elements.find((el) => selectedIds.has(el.id));
          if (selectedElement) {
            const handle = getResizeHandle(selectedElement, worldPos.x, worldPos.y, viewport);
            if (handle) {
              setInteractionMode("resizing");
              setResizeHandle(handle);
              setStartPoint(worldPos);
              return;
            }

            // Check for rotate handle
            if (isInRotateHandle(selectedElement, worldPos.x, worldPos.y, viewport)) {
              setInteractionMode("rotating");
              setStartPoint(worldPos);
              return;
            }
          }
        }

        // Hit test elements (reverse order for top-to-bottom)
        let hitElement: Element | null = null;
        for (let i = elements.length - 1; i >= 0; i--) {
          if (hitTestElement(elements[i], worldPos.x, worldPos.y, viewport)) {
            hitElement = elements[i];
            break;
          }
        }

        if (hitElement) {
          // Double-click to edit text
          if (e.detail === 2 && (hitElement.type === "text" || hitElement.type === "note")) {
            selectElement(hitElement.id, false);
            setEditingElementId(hitElement.id);
            setInteractionMode("editing-text");
            return;
          }

          // Select element
          if (!selectedIds.has(hitElement.id)) {
            selectElement(hitElement.id, shiftPressed);
          }
          setInteractionMode("moving");
          setStartPoint(worldPos);
          setMoveOffset({ x: worldPos.x - hitElement.x, y: worldPos.y - hitElement.y });
        } else {
          // Start drag selection
          if (!shiftPressed) {
            clearSelection();
          }
          setInteractionMode("selecting");
          setDragStart(worldPos);
          setSelectionBox({ x: screenX, y: screenY, width: 0, height: 0 });
        }
        return;
      }

      // Drawing mode
      if (activeTool !== "select" && e.button === 0) {
        // Text and note tools create immediately on click
        if (activeTool === "text" || activeTool === "note") {
          const newElement: Element = {
            id: nanoid(),
            type: activeTool,
            x: worldPos.x,
            y: worldPos.y,
            width: 200,
            height: activeTool === "note" ? 200 : 100,
            angle: 0,
            strokeColor: "#000000",
            fillColor: activeTool === "note" ? "#fef08a" : "transparent",
            strokeWidth: activeTool === "note" ? 2 : 0,
            roughness: 1,
            opacity: 1,
            text: "",
            fontSize: activeTool === "note" ? 16 : 20,
            fontFamily: "Arial",
            textAlign: "left",
          };

          addElement(newElement);
          selectElement(newElement.id, false);
          setEditingElementId(newElement.id);
          setInteractionMode("editing-text");
          return;
        }

        setInteractionMode("drawing");
        setStartPoint(worldPos);

        const newElement: Element = {
          id: nanoid(),
          type: activeTool,
          x: worldPos.x,
          y: worldPos.y,
          width: 0,
          height: 0,
          angle: 0,
          strokeColor: "#000000",
          fillColor: activeTool === "freedraw" ? "transparent" : "#ced4da",
          strokeWidth: 2,
          roughness: 1,
          opacity: 1,
          points: activeTool === "line" || activeTool === "arrow" || activeTool === "freedraw"
            ? [[0, 0]]
            : undefined,
        };

        setCurrentElement(newElement);
      }
    },
    [spacePressed, activeTool, viewport, selectedIds, elements, shiftPressed, selectElement, clearSelection, addElement]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!canvasRef.current) return;

      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const worldPos = screenToWorld(screenX, screenY, viewport);

      // Panning
      if (isPanning) {
        const dx = e.clientX - panStart.x;
        const dy = e.clientY - panStart.y;
        setViewport({
          scrollX: viewport.scrollX + dx,
          scrollY: viewport.scrollY + dy,
        });
        setPanStart({ x: e.clientX, y: e.clientY });
        return;
      }

      // Moving
      if (interactionMode === "moving" && startPoint && moveOffset) {
        const dx = worldPos.x - startPoint.x;
        const dy = worldPos.y - startPoint.y;

        selectedIds.forEach((id) => {
          const element = elements.find((el) => el.id === id);
          if (element) {
            updateElement(id, {
              x: element.x + dx,
              y: element.y + dy,
            });
          }
        });

        setStartPoint(worldPos);
        return;
      }

      // Resizing
      if (interactionMode === "resizing" && startPoint && resizeHandle && selectedIds.size === 1) {
        const element = elements.find((el) => selectedIds.has(el.id));
        if (element) {
          const dx = worldPos.x - startPoint.x;
          const dy = worldPos.y - startPoint.y;

          let newX = element.x;
          let newY = element.y;
          let newWidth = element.width;
          let newHeight = element.height;

          // Apply resize based on handle
          if (resizeHandle.includes("e")) {
            newWidth = Math.max(10, element.width + dx);
          }
          if (resizeHandle.includes("w")) {
            newWidth = Math.max(10, element.width - dx);
            newX = element.x + dx;
          }
          if (resizeHandle.includes("s")) {
            newHeight = Math.max(10, element.height + dy);
          }
          if (resizeHandle.includes("n")) {
            newHeight = Math.max(10, element.height - dy);
            newY = element.y + dy;
          }

          updateElement(element.id, {
            x: newX,
            y: newY,
            width: newWidth,
            height: newHeight,
          });

          setStartPoint(worldPos);
        }
        return;
      }

      // Rotating
      if (interactionMode === "rotating" && startPoint && selectedIds.size === 1) {
        const element = elements.find((el) => selectedIds.has(el.id));
        if (element) {
          const centerX = element.x + element.width / 2;
          const centerY = element.y + element.height / 2;

          const startAngle = Math.atan2(startPoint.y - centerY, startPoint.x - centerX);
          const currentAngle = Math.atan2(worldPos.y - centerY, worldPos.x - centerX);
          const deltaAngle = currentAngle - startAngle;

          updateElement(element.id, {
            angle: element.angle + deltaAngle,
          });

          setStartPoint(worldPos);
        }
        return;
      }

      // Drag selecting
      if (interactionMode === "selecting" && dragStart) {
        const width = screenX - selectionBox!.x;
        const height = screenY - selectionBox!.y;
        setSelectionBox({
          x: width < 0 ? screenX : selectionBox!.x,
          y: height < 0 ? screenY : selectionBox!.y,
          width: Math.abs(width),
          height: Math.abs(height),
        });
        return;
      }

      // Drawing
      if (interactionMode === "drawing" && currentElement && startPoint) {
        let updated = { ...currentElement };

        if (activeTool === "rectangle" || activeTool === "ellipse") {
          let width = worldPos.x - startPoint.x;
          let height = worldPos.y - startPoint.y;

          if (shiftPressed) {
            const size = Math.max(Math.abs(width), Math.abs(height));
            width = width >= 0 ? size : -size;
            height = height >= 0 ? size : -size;
          }

          updated.width = Math.abs(width);
          updated.height = Math.abs(height);
          updated.x = width < 0 ? startPoint.x + width : startPoint.x;
          updated.y = height < 0 ? startPoint.y + height : startPoint.y;
        } else if (activeTool === "line" || activeTool === "arrow") {
          let endX = worldPos.x - startPoint.x;
          let endY = worldPos.y - startPoint.y;

          if (shiftPressed) {
            const angle = Math.atan2(endY, endX);
            const length = Math.sqrt(endX * endX + endY * endY);
            const snapAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
            endX = length * Math.cos(snapAngle);
            endY = length * Math.sin(snapAngle);
          }

          updated.points = [[0, 0], [endX, endY]];
          updated.width = Math.abs(endX);
          updated.height = Math.abs(endY);
        } else if (activeTool === "freedraw") {
          const points = currentElement.points || [];
          points.push([worldPos.x - startPoint.x, worldPos.y - startPoint.y]);
          updated.points = points;

          const xs = points.map(p => p[0]);
          const ys = points.map(p => p[1]);
          updated.width = Math.max(...xs) - Math.min(...xs);
          updated.height = Math.max(...ys) - Math.min(...ys);
        }

        setCurrentElement(updated);
      }
    },
    [isPanning, panStart, viewport, interactionMode, startPoint, moveOffset, resizeHandle, dragStart, selectionBox, currentElement, activeTool, shiftPressed, selectedIds, elements, setViewport, updateElement]
  );

  const handleMouseUp = useCallback(() => {
    if (interactionMode === "drawing" && currentElement) {
      const hasSize = currentElement.width > 1 || currentElement.height > 1 ||
                      (currentElement.points && currentElement.points.length > 1);

      if (hasSize) {
        addElement(currentElement);
      }

      setCurrentElement(null);
      setStartPoint(null);
    }

    if (interactionMode === "selecting" && dragStart && selectionBox) {
      // Select elements in selection box
      const worldStart = screenToWorld(selectionBox.x, selectionBox.y, viewport);
      const worldEnd = screenToWorld(
        selectionBox.x + selectionBox.width,
        selectionBox.y + selectionBox.height,
        viewport
      );

      const minX = Math.min(worldStart.x, worldEnd.x);
      const minY = Math.min(worldStart.y, worldEnd.y);
      const maxX = Math.max(worldStart.x, worldEnd.x);
      const maxY = Math.max(worldStart.y, worldEnd.y);

      const selectedInBox = elements.filter((el) => {
        return el.x >= minX && el.y >= minY &&
               el.x + el.width <= maxX && el.y + el.height <= maxY;
      }).map((el) => el.id);

      if (selectedInBox.length > 0) {
        selectMultiple(selectedInBox);
      }

      setSelectionBox(null);
      setDragStart(null);
    }

    setInteractionMode("none");
    setIsPanning(false);
    setResizeHandle(null);
    setMoveOffset(null);
  }, [interactionMode, currentElement, dragStart, selectionBox, viewport, elements, addElement, selectMultiple]);

  // Attach wheel listener
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden"
      style={{
        cursor: spacePressed || isPanning
          ? "grab"
          : activeTool === "select"
          ? "default"
          : "crosshair"
      }}
    >
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="w-full h-full"
      />

      {/* Text Editor Overlay */}
      {editingElementId && (() => {
        const element = elements.find((el) => el.id === editingElementId);
        if (!element || (element.type !== "text" && element.type !== "note")) return null;

        return (
          <TextEditorOverlay
            x={element.x}
            y={element.y}
            width={element.width}
            height={element.height}
            text={element.text || ""}
            fontSize={element.fontSize || 20}
            fontFamily={element.fontFamily || "Arial"}
            textAlign={element.textAlign || "left"}
            zoom={viewport.zoom}
            scrollX={viewport.scrollX}
            scrollY={viewport.scrollY}
            onChange={(text) => updateElement(editingElementId, { text })}
            onBlur={() => {
              setEditingElementId(null);
              setInteractionMode("none");
            }}
          />
        );
      })()}
    </div>
  );
}
