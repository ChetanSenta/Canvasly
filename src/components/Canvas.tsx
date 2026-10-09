// @ts-nocheck

"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import { Stage, Layer, Rect, Circle, Line } from "react-konva";
import { KonvaEventObject } from "konva/lib/Node";
import { useCanvasStore, Shape as ShapeType } from "@/lib/store/canvasStore";
import Shape from "./Shape";
import ShapeTransformer from "./ShapeTransformer";
import TextEditor from "./TextEditor";
import ContextMenu from "./ContextMenu";
import { useAutoSave } from "@/hooks/useAutoSave";

// Preview shape state during drawing
interface PreviewShape {
  type: "rectangle" | "circle" | "line" | "text" | "sticky" | "arrow";
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  points?: number[];
  arrowStart?: boolean;
  arrowEnd?: boolean;
}

// Connector creation state
interface ConnectorCreationState {
  startShapeId: string | null;
  startPoint: { x: number; y: number } | null;
  currentPoint: { x: number; y: number } | null;
}

interface CanvasProps {
  canvasStageRef?: React.RefObject<any>;
}

export default function Canvas({ canvasStageRef }: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = canvasStageRef || useRef<any>(null);

  // Enable auto-save
  useAutoSave();

  // Get state and actions from store (must be first)
  const {
    shapes,
    selectedIds,
    tool,
    zoom,
    panOffset,
    stageSize,
    setZoom,
    setPanOffset,
    setStageSize,
    selectShape,
    addShape,
    updateShape,
    deleteShape,
    deleteSelected,
    clearSelection,
    saveToHistory,
    undo,
    redo,
    duplicateShapes,
    bringToFront,
    sendToBack,
    bringForward,
    sendBackward,
  } = useCanvasStore();

  // Track drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [previewShape, setPreviewShape] = useState<PreviewShape | null>(null);

  // Track connector creation state
  const [connectorState, setConnectorState] = useState<ConnectorCreationState>({
    startShapeId: null,
    startPoint: null,
    currentPoint: null,
  });

  // Track text editing state
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Track multi-select box state
  const [selectionBox, setSelectionBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  // Clipboard state
  const clipboardRef = useRef<ShapeType[]>([]);

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs or editing text
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || editingTextId) {
        return;
      }

      // Undo/Redo
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
      // Copy
      else if ((e.metaKey || e.ctrlKey) && e.key === "c") {
        e.preventDefault();
        if (selectedIds.length > 0) {
          clipboardRef.current = shapes.filter((s) => selectedIds.includes(s.id));
        }
      }
      // Paste
      else if ((e.metaKey || e.ctrlKey) && e.key === "v") {
        e.preventDefault();
        if (clipboardRef.current.length > 0) {
          saveToHistory();
          const newIds: string[] = [];
          clipboardRef.current.forEach((shape) => {
            const newId = addShape({
              ...shape,
              x: shape.x + 20,
              y: shape.y + 20,
            });
            newIds.push(newId);
          });
          selectShape(newIds[0], false);
          if (newIds.length > 1) {
            newIds.slice(1).forEach((id) => selectShape(id, true));
          }
        }
      }
      // Duplicate
      else if ((e.metaKey || e.ctrlKey) && e.key === "d") {
        e.preventDefault();
        if (selectedIds.length > 0) {
          saveToHistory();
          duplicateShapes(selectedIds);
        }
      }
      // Delete
      else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (selectedIds.length > 0) {
          saveToHistory();
          deleteSelected();
        }
      }
      // Select all
      else if ((e.metaKey || e.ctrlKey) && e.key === "a") {
        e.preventDefault();
        shapes.forEach((shape, i) => {
          selectShape(shape.id, i > 0);
        });
      }
      // Bring to front
      else if ((e.metaKey || e.ctrlKey) && e.key === "]") {
        e.preventDefault();
        if (selectedIds.length === 1) {
          saveToHistory();
          bringToFront(selectedIds[0]);
        }
      }
      // Send to back
      else if ((e.metaKey || e.ctrlKey) && e.key === "[") {
        e.preventDefault();
        if (selectedIds.length === 1) {
          saveToHistory();
          sendToBack(selectedIds[0]);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo, selectedIds, shapes, editingTextId, saveToHistory, duplicateShapes, deleteSelected, selectShape, addShape, bringToFront, sendToBack]);

  // Track refs for all shapes (for transformer)
  const shapeRefs = useRef<Map<string, React.RefObject<any>>>(new Map());

  // Ensure refs exist for all shapes
  useEffect(() => {
    shapes.forEach((shape) => {
      if (!shapeRefs.current.has(shape.id)) {
        shapeRefs.current.set(shape.id, { current: null } as React.RefObject<any>);
      }
    });
  }, [shapes]);

  // Get ref for selected shape
  const selectedShapeRef = selectedIds.length === 1
    ? shapeRefs.current.get(selectedIds[0]) || { current: null }
    : { current: null };

  // Update stage size when container resizes
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setStageSize({
          width: rect.width,
          height: rect.height,
        });
      }
    };

    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [setStageSize]);

  // Handle mouse wheel zoom - zoom centered on cursor
  const handleWheel = useCallback(
    (e: KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();

      const stage = stageRef.current;
      if (!stage) return;

      // Get mouse position on screen
      const mousePointTo = {
        x: stage.getPointerPosition()!.x / zoom - panOffset.x / zoom,
        y: stage.getPointerPosition()!.y / zoom - panOffset.y / zoom,
      };

      // Determine zoom direction and calculate new zoom
      const scaleBy = 1.1;
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const newZoom = direction > 0 ? zoom * scaleBy : zoom / scaleBy;

      // Clamp zoom between 10% and 500%
      const clampedZoom = Math.max(0.1, Math.min(5, newZoom));

      // Calculate new pan offset to zoom into cursor position
      const newPanOffset = {
        x: -(mousePointTo.x - stage.getPointerPosition()!.x / clampedZoom) * clampedZoom,
        y: -(mousePointTo.y - stage.getPointerPosition()!.y / clampedZoom) * clampedZoom,
      };

      setZoom(clampedZoom);
      setPanOffset(newPanOffset);
    },
    [zoom, panOffset, setZoom, setPanOffset]
  );

  // Convert screen coordinates to world coordinates
  const screenToWorld = useCallback(
    (screenX: number, screenY: number) => {
      return {
        x: (screenX - panOffset.x) / zoom,
        y: (screenY - panOffset.y) / zoom,
      };
    },
    [zoom, panOffset]
  );

  // Get random color for shapes
  const getRandomColor = useCallback(() => {
    const colors = ["#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEAA7", "#DDA0DD", "#74B9FF", "#A29BFE"];
    return colors[Math.floor(Math.random() * colors.length)];
  }, []);

  // Handle mouse down - start drawing shape, connector, or selection box
  const handleMouseDown = useCallback(
    (e: KonvaEventObject<any>) => {
      // Only handle if clicked on stage (empty area)
      if (e.target !== e.target.getStage()) return;

      const stage = stageRef.current;
      const pointerPos = stage.getPointerPosition();
      const worldPos = screenToWorld(pointerPos.x, pointerPos.y);

      // In select mode, start selection box
      if (tool === "select") {
        setIsDrawing(true);
        setStartPoint(worldPos);
        setSelectionBox({ x: worldPos.x, y: worldPos.y, width: 0, height: 0 });
        return;
      }

      // For text and sticky notes, create immediately on click (no drag-to-size)
      if (tool === "text" || tool === "sticky") {
        // Save state before creating shape
        saveToHistory();

        const colors = ["#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEAA7", "#DDA0DD", "#74B9FF", "#A29BFE"];
        const stickyColors = ["#FFEAA7", "#FFB3BA", "#BAFFC9", "#BAE1FF", "#FFFFBA", "#FFDFBA", "#E0BBE4", "#BAFFDE"];
        const randomColor = tool === "sticky"
          ? stickyColors[Math.floor(Math.random() * stickyColors.length)]
          : colors[Math.floor(Math.random() * colors.length)];

        if (tool === "text") {
          addShape({
            type: "text",
            x: worldPos.x,
            y: worldPos.y,
            width: 200,
            height: 50,
            fill: "#333",
            stroke: "transparent",
            strokeWidth: 0,
            rotation: 0,
            text: "Double-click to edit",
            fontSize: 20,
            fontFamily: "Arial",
            textColor: "#333",
            textAlign: "left",
          });
        } else if (tool === "sticky") {
          addShape({
            type: "sticky",
            x: worldPos.x,
            y: worldPos.y,
            width: 200,
            height: 200,
            fill: randomColor,
            stroke: "#333",
            strokeWidth: 1,
            rotation: 0,
            text: "",
            fontSize: 16,
            fontFamily: "Arial",
            stickyColor: randomColor,
          });
        }
        return;
      }

      // For connector tool, handle shape clicks (not stage clicks)
      if (tool === "connector") {
        // Connectors are handled in handleShapeClick for shape-to-shape connections
        return;
      }

      setIsDrawing(true);
      setStartPoint(worldPos);

      // Create preview shape
      const preview: PreviewShape = {
        type: tool as "rectangle" | "circle" | "line" | "arrow",
        x: worldPos.x,
        y: worldPos.y,
        width: 0,
        height: 0,
        fill: tool !== "line" && tool !== "arrow" ? getRandomColor() : "",
        stroke: tool === "line" || tool === "arrow" ? getRandomColor() : "#333",
        strokeWidth: tool === "line" || tool === "arrow" ? 3 : 2,
      };

      if (tool === "line" || tool === "arrow") {
        preview.points = [0, 0, 0, 0];
        if (tool === "arrow") {
          preview.arrowEnd = true;
        }
      }

      setPreviewShape(preview);
    },
    [tool, screenToWorld, getRandomColor, addShape, saveToHistory]
  );

  // Handle mouse move - update preview shape while drawing, selection box, or connector preview
  const handleMouseMove = useCallback(
    (e: KonvaEventObject<any>) => {
      const stage = stageRef.current;
      const pointerPos = stage.getPointerPosition();
      const worldPos = screenToWorld(pointerPos.x, pointerPos.y);

      // Handle connector preview - update current point while creating connector
      if (tool === "connector" && connectorState.startShapeId) {
        setConnectorState({
          ...connectorState,
          currentPoint: worldPos,
        });
        return;
      }

      // Handle selection box
      if (tool === "select" && isDrawing && startPoint && selectionBox) {
        const width = worldPos.x - startPoint.x;
        const height = worldPos.y - startPoint.y;
        const x = width < 0 ? worldPos.x : startPoint.x;
        const y = height < 0 ? worldPos.y : startPoint.y;
        setSelectionBox({ x, y, width: Math.abs(width), height: Math.abs(height) });
        return;
      }

      if (!isDrawing || !startPoint || !previewShape) return;

      // Calculate dimensions based on start and current position
      const width = Math.abs(worldPos.x - startPoint.x);
      const height = Math.abs(worldPos.y - startPoint.y);
      const minX = Math.min(worldPos.x, startPoint.x);
      const minY = Math.min(worldPos.y, startPoint.y);

      // Update preview shape
      if (previewShape.type === "rectangle") {
        setPreviewShape({
          ...previewShape,
          x: minX,
          y: minY,
          width,
          height,
        });
      } else if (previewShape.type === "circle") {
        // For circle, use the center and radius
        const radius = Math.max(width, height) / 2;
        const centerX = (worldPos.x + startPoint.x) / 2;
        const centerY = (worldPos.y + startPoint.y) / 2;
        setPreviewShape({
          ...previewShape,
          x: centerX,
          y: centerY,
          width: radius * 2,
          height: radius * 2,
        });
      } else if (previewShape.type === "line" || previewShape.type === "arrow") {
        setPreviewShape({
          ...previewShape,
          x: startPoint.x,
          y: startPoint.y,
          points: [0, 0, worldPos.x - startPoint.x, worldPos.y - startPoint.y],
        });
      }
    },
    [isDrawing, startPoint, previewShape, screenToWorld, tool, connectorState, selectionBox]
  );

  // Handle mouse up - finalize shape creation or selection box
  const handleMouseUp = useCallback(
    (e: KonvaEventObject<any>) => {
      // Handle selection box completion
      if (tool === "select" && isDrawing && selectionBox) {
        // Find all shapes that intersect with selection box
        const selectedShapeIds = shapes.filter((shape) => {
          const shapeRight = shape.x + shape.width;
          const shapeBottom = shape.y + shape.height;
          const boxRight = selectionBox.x + selectionBox.width;
          const boxBottom = selectionBox.y + selectionBox.height;

          return !(
            shapeRight < selectionBox.x ||
            shape.x > boxRight ||
            shapeBottom < selectionBox.y ||
            shape.y > boxBottom
          );
        }).map((s) => s.id);

        // Select all shapes in box
        if (selectedShapeIds.length > 0) {
          selectedShapeIds.forEach((id, i) => {
            selectShape(id, i > 0);
          });
        }

        setIsDrawing(false);
        setStartPoint(null);
        setSelectionBox(null);
        return;
      }

      if (!isDrawing || !previewShape) return;

      // Only create shape if it has some size (not just a click)
      const hasSize = previewShape.type === "line" || previewShape.type === "arrow"
        ? (previewShape.points && (Math.abs(previewShape.points[2]) > 5 || Math.abs(previewShape.points[3]) > 5))
        : (previewShape.width > 5 && previewShape.height > 5);

      if (hasSize) {
        // Save state before creating shape
        saveToHistory();

        // Create the actual shape
        if (previewShape.type === "line" || previewShape.type === "arrow") {
          addShape({
            type: previewShape.type,
            x: previewShape.x,
            y: previewShape.y,
            width: Math.abs(previewShape.points?.[2] || 0),
            height: Math.abs(previewShape.points?.[3] || 0),
            fill: "",
            stroke: previewShape.stroke,
            strokeWidth: previewShape.strokeWidth,
            rotation: 0,
            points: previewShape.points,
            arrowStart: previewShape.arrowStart,
            arrowEnd: previewShape.arrowEnd,
          });
        } else if (previewShape.type === "rectangle") {
          addShape({
            type: "rectangle",
            x: previewShape.x,
            y: previewShape.y,
            width: previewShape.width,
            height: previewShape.height,
            fill: previewShape.fill,
            stroke: previewShape.stroke,
            strokeWidth: previewShape.strokeWidth,
            rotation: 0,
          });
        } else if (previewShape.type === "circle") {
          addShape({
            type: "circle",
            x: previewShape.x,
            y: previewShape.y,
            width: previewShape.width,
            height: previewShape.height,
            fill: previewShape.fill,
            stroke: previewShape.stroke,
            strokeWidth: previewShape.strokeWidth,
            rotation: 0,
          });
        }
      }

      // Reset drawing state
      setIsDrawing(false);
      setStartPoint(null);
      setPreviewShape(null);
    },
    [isDrawing, previewShape, addShape, saveToHistory, tool, selectionBox, shapes, selectShape]
  );

  // Handle click on empty canvas area (for selection only now)
  const handleStageClick = useCallback(
    (e: KonvaEventObject<any>) => {
      // If clicked on empty area (not on a shape) and in select mode
      if (e.target === e.target.getStage() && tool === "select") {
        clearSelection();
      }
    },
    [tool, clearSelection]
  );

  // Handle right-click context menu
  const handleContextMenu = useCallback(
    (e: KonvaEventObject<PointerEvent>) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      const pointerPos = stage.getPointerPosition();
      setContextMenu({ x: pointerPos.x, y: pointerPos.y });
    },
    []
  );

  // Handle pan (dragging the stage when in select mode)
  const handleStageDragEnd = useCallback(
    (e: KonvaEventObject<DragEvent>) => {
      const stage = e.target;
      if (stage === stageRef.current) {
        setPanOffset({
          x: stage.x(),
          y: stage.y(),
        });
      }
    },
    [setPanOffset]
  );

  // Handle shape selection and connector creation
  const handleShapeClick = useCallback(
    (id: string, e: KonvaEventObject<MouseEvent>) => {
      e.cancelBubble = true; // Prevent stage click

      // Handle connector creation: click first shape, then click second shape
      if (tool === "connector") {
        if (!connectorState.startShapeId) {
          // First click - start creating connector
          const startShape = shapes.find((s) => s.id === id);
          if (startShape) {
            setConnectorState({
              startShapeId: id,
              startPoint: { x: startShape.x + startShape.width / 2, y: startShape.y + startShape.height / 2 },
              currentPoint: { x: startShape.x + startShape.width / 2, y: startShape.y + startShape.height / 2 },
            });
          }
        } else if (connectorState.startShapeId && connectorState.startShapeId !== id) {
          // Second click on different shape - complete connector
          const startShape = shapes.find((s) => s.id === connectorState.startShapeId);
          const endShape = shapes.find((s) => s.id === id);

          if (startShape && endShape) {
            const startCenter = {
              x: startShape.x + startShape.width / 2,
              y: startShape.y + startShape.height / 2,
            };
            const endCenter = {
              x: endShape.x + endShape.width / 2,
              y: endShape.y + endShape.height / 2,
            };

            // Save state before creating connector
            saveToHistory();

            addShape({
              type: "connector",
              x: startCenter.x,
              y: startCenter.y,
              width: endCenter.x - startCenter.x,
              height: endCenter.y - startCenter.y,
              fill: "",
              stroke: "#333",
              strokeWidth: 2,
              rotation: 0,
              points: [0, 0, endCenter.x - startCenter.x, endCenter.y - startCenter.y],
              connectorStartId: connectorState.startShapeId,
              connectorEndId: id,
            });
          }

          // Reset connector state
          setConnectorState({
            startShapeId: null,
            startPoint: null,
            currentPoint: null,
          });
        }
        return;
      }

      const isShiftPressed = e.evt.shiftKey;
      selectShape(id, isShiftPressed);
    },
    [tool, connectorState, shapes, selectShape, addShape, saveToHistory]
  );

  // Handle double-click to edit text
  const handleShapeDoubleClick = useCallback(
    (id: string) => {
      const shape = shapes.find((s) => s.id === id);
      if (shape && (shape.type === "text" || shape.type === "sticky")) {
        setEditingTextId(id);
      }
    },
    [shapes]
  );

  // Render preview shape while drawing
  const renderPreviewShape = () => {
    if (!previewShape) return null;

    if (previewShape.type === "rectangle") {
      return (
        <Rect
          x={previewShape.x}
          y={previewShape.y}
          width={previewShape.width}
          height={previewShape.height}
          fill={previewShape.fill}
          stroke={previewShape.stroke}
          strokeWidth={previewShape.strokeWidth}
          opacity={0.7}
          dash={[5, 5]}
        />
      );
    } else if (previewShape.type === "circle") {
      return (
        <Circle
          x={previewShape.x}
          y={previewShape.y}
          radius={previewShape.width / 2}
          fill={previewShape.fill}
          stroke={previewShape.stroke}
          strokeWidth={previewShape.strokeWidth}
          opacity={0.7}
          dash={[5, 5]}
        />
      );
    } else if (previewShape.type === "line" || previewShape.type === "arrow") {
      return (
        <Line
          x={previewShape.x}
          y={previewShape.y}
          points={previewShape.points}
          stroke={previewShape.stroke}
          strokeWidth={previewShape.strokeWidth}
          opacity={0.7}
          dash={[5, 5]}
          lineCap="round"
          lineJoin="round"
          pointerLength={10}
          pointerWidth={10}
          pointerAtBeginning={previewShape.arrowStart}
          pointerAtEnding={previewShape.arrowEnd}
        />
      );
    }
    return null;
  };

  // Render connector preview while creating
  const renderConnectorPreview = () => {
    if (!connectorState.startShapeId || !connectorState.startPoint || !connectorState.currentPoint) return null;

    return (
      <Line
        x={connectorState.startPoint.x}
        y={connectorState.startPoint.y}
        points={[0, 0, connectorState.currentPoint.x - connectorState.startPoint.x, connectorState.currentPoint.y - connectorState.startPoint.y]}
        stroke="#333"
        strokeWidth={2}
        opacity={0.7}
        dash={[5, 5]}
        lineCap="round"
        lineJoin="round"
      />
    );
  };

  return (
    <div ref={containerRef} className="flex-1 bg-neutral-100 overflow-hidden">
      {/* Infinite Canvas Stage */}
      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        onWheel={handleWheel}
        onClick={handleStageClick}
        onTap={handleStageClick}
        onContextMenu={handleContextMenu}
        onMouseDown={handleMouseDown as any}
        onMouseMove={handleMouseMove as any}
        onMouseUp={handleMouseUp as any}
        onMouseLeave={handleMouseUp as any}
        onTouchStart={handleMouseDown as any}
        onTouchMove={handleMouseMove as any}
        onTouchEnd={handleMouseUp as any}
        draggable={tool === "select" && !isDrawing} // Only allow dragging in select mode and not while drawing
        onDragEnd={handleStageDragEnd}
        x={panOffset.x}
        y={panOffset.y}
        scaleX={zoom}
        scaleY={zoom}
        className={tool === "select" ? "cursor-grab" : "cursor-crosshair"}
      >
        {/* Main shapes layer */}
        <Layer>
          {shapes.map((shape) => {
            const isSelected = selectedIds.includes(shape.id);

            // Get or create ref for this shape
            let shapeRef = shapeRefs.current.get(shape.id);
            if (!shapeRef) {
              shapeRef = { current: null };
              shapeRefs.current.set(shape.id, shapeRef);
            }

            return (
              <Shape
                key={shape.id}
                ref={shapeRef}
                shape={shape}
                isSelected={isSelected}
                onSelect={(e) => handleShapeClick(shape.id, e)}
                onDoubleClick={() => handleShapeDoubleClick(shape.id)}
              />
            );
          })}

          {/* Preview shape while drawing */}
          {previewShape && renderPreviewShape()}

          {/* Selection box while multi-selecting */}
          {selectionBox && (
            <Rect
              x={selectionBox.x}
              y={selectionBox.y}
              width={selectionBox.width}
              height={selectionBox.height}
              fill="rgba(0, 102, 255, 0.1)"
              stroke="#0066FF"
              strokeWidth={1}
              dash={[5, 5]}
            />
          )}

          {/* Connector preview while creating */}
          {renderConnectorPreview()}

          {/* Shape transformer for selected shapes */}
          {selectedIds.length === 1 && (
            <ShapeTransformer selectedShapeRef={selectedShapeRef} />
          )}
        </Layer>
      </Stage>

      {/* Text Editor Overlay */}
      {editingTextId && (() => {
        const shape = shapes.find((s) => s.id === editingTextId);
        if (!shape || (shape.type !== "text" && shape.type !== "sticky")) return null;

        return (
          <TextEditor
            x={shape.x}
            y={shape.y}
            width={shape.type === "sticky" ? shape.width - 20 : shape.width}
            height={shape.type === "sticky" ? shape.height - 20 : shape.height}
            value={shape.text || ""}
            fontSize={shape.fontSize || 16}
            fontFamily={shape.fontFamily || "Arial"}
            color={shape.type === "text" ? (shape.textColor || "#333") : "#333"}
            align={shape.textAlign || "left"}
            rotation={shape.rotation || 0}
            zoom={zoom}
            panOffset={panOffset}
            onChange={(text) => updateShape(editingTextId, { text })}
            onBlur={() => {
              saveToHistory();
              setEditingTextId(null);
            }}
          />
        );
      })()}

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          onCopy={() => {
            if (selectedIds.length > 0) {
              clipboardRef.current = shapes.filter((s) => selectedIds.includes(s.id));
            }
          }}
          onPaste={() => {
            if (clipboardRef.current.length > 0) {
              saveToHistory();
              const newIds: string[] = [];
              clipboardRef.current.forEach((shape) => {
                const newId = addShape({
                  ...shape,
                  x: shape.x + 20,
                  y: shape.y + 20,
                });
                newIds.push(newId);
              });
              selectShape(newIds[0], false);
              if (newIds.length > 1) {
                newIds.slice(1).forEach((id) => selectShape(id, true));
              }
            }
          }}
          onDuplicate={() => {
            if (selectedIds.length > 0) {
              saveToHistory();
              duplicateShapes(selectedIds);
            }
          }}
          onDelete={() => {
            if (selectedIds.length > 0) {
              saveToHistory();
              deleteSelected();
            }
          }}
          onBringToFront={() => {
            if (selectedIds.length === 1) {
              saveToHistory();
              bringToFront(selectedIds[0]);
            }
          }}
          onSendToBack={() => {
            if (selectedIds.length === 1) {
              saveToHistory();
              sendToBack(selectedIds[0]);
            }
          }}
          onBringForward={() => {
            if (selectedIds.length === 1) {
              saveToHistory();
              bringForward(selectedIds[0]);
            }
          }}
          onSendBackward={() => {
            if (selectedIds.length === 1) {
              saveToHistory();
              sendBackward(selectedIds[0]);
            }
          }}
          hasSelection={selectedIds.length > 0}
          hasClipboard={clipboardRef.current.length > 0}
        />
      )}
    </div>
  );
}
