"use client";

import { useCanvasStore, Element } from "@/lib/store/canvasStore.new";

export default function PropertiesPanel() {
  const { selectedIds, elements, updateElement } = useCanvasStore();

  const selectedElements = elements.filter((el) => selectedIds.has(el.id));
  const singleElement = selectedElements.length === 1 ? selectedElements[0] : null;

  // Get common property or undefined if mixed
  const getCommonProperty = <K extends keyof Element>(key: K): Element[K] | undefined => {
    if (selectedElements.length === 0) return undefined;
    const first = selectedElements[0][key];
    const allSame = selectedElements.every((el) => el[key] === first);
    return allSame ? first : undefined;
  };

  const strokeColor = getCommonProperty("strokeColor") || "#000000";
  const fillColor = getCommonProperty("fillColor") || "#ced4da";
  const strokeWidth = getCommonProperty("strokeWidth") || 2;
  const roughness = getCommonProperty("roughness") || 1;
  const opacity = getCommonProperty("opacity") || 1;
  const fillStyle = getCommonProperty("fillStyle") || "hachure";
  const strokeStyle = getCommonProperty("strokeStyle") || "solid";

  const handleChange = (property: string, value: any) => {
    selectedIds.forEach((id) => {
      updateElement(id, { [property]: value });
    });
  };

  const handleLayerChange = (action: "front" | "back" | "forward" | "backward") => {
    if (selectedIds.size !== 1) return;

    const id = Array.from(selectedIds)[0];
    const index = elements.findIndex((el) => el.id === id);

    if (index === -1) return;

    const { elements: currentElements } = useCanvasStore.getState();
    const newElements = [...currentElements];
    const [element] = newElements.splice(index, 1);

    let newIndex = index;
    if (action === "front") newIndex = newElements.length;
    else if (action === "back") newIndex = 0;
    else if (action === "forward") newIndex = Math.min(index + 1, newElements.length);
    else if (action === "backward") newIndex = Math.max(index - 1, 0);

    newElements.splice(newIndex, 0, element);

    // Update store with new order
    useCanvasStore.setState({ elements: newElements });
  };

  if (selectedElements.length === 0) {
    return (
      <div className="absolute top-4 right-4 z-10 bg-white rounded-xl shadow-lg border border-neutral-200 w-64 p-4">
        <h3 className="font-semibold text-sm mb-3">Properties</h3>
        <p className="text-xs text-neutral-500">
          Select an element to edit properties
        </p>
      </div>
    );
  }

  return (
    <div className="absolute top-4 right-4 z-10 bg-white rounded-xl shadow-lg border border-neutral-200 w-64 p-4 max-h-[calc(100vh-2rem)] overflow-y-auto">
      <h3 className="font-semibold text-sm mb-3">
        Properties {selectedElements.length > 1 && `(${selectedElements.length})`}
      </h3>

      {/* Stroke Color */}
      <div className="mb-4">
        <label className="text-xs font-medium text-neutral-600 mb-1 block">
          Stroke Color
        </label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={strokeColor}
            onChange={(e) => handleChange("strokeColor", e.target.value)}
            className="w-full h-8 rounded border border-neutral-300 cursor-pointer"
          />
          <input
            type="text"
            value={strokeColor}
            onChange={(e) => handleChange("strokeColor", e.target.value)}
            className="w-20 px-2 py-1 text-xs border border-neutral-300 rounded"
          />
        </div>
      </div>

      {/* Fill Color */}
      {selectedElements.every((el) => el.type !== "line" && el.type !== "arrow" && el.type !== "freedraw") && (
        <>
          <div className="mb-4">
            <label className="text-xs font-medium text-neutral-600 mb-1 block">
              Fill Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={fillColor}
                onChange={(e) => handleChange("fillColor", e.target.value)}
                className="w-full h-8 rounded border border-neutral-300 cursor-pointer"
              />
              <input
                type="text"
                value={fillColor}
                onChange={(e) => handleChange("fillColor", e.target.value)}
                className="w-20 px-2 py-1 text-xs border border-neutral-300 rounded"
              />
            </div>
          </div>

          {/* Fill Style */}
          <div className="mb-4">
            <label className="text-xs font-medium text-neutral-600 mb-1 block">
              Fill Style
            </label>
            <select
              value={fillStyle}
              onChange={(e) => handleChange("fillStyle", e.target.value)}
              className="w-full px-2 py-1.5 text-xs border border-neutral-300 rounded"
            >
              <option value="hachure">Hachure</option>
              <option value="cross-hatch">Cross-Hatch</option>
              <option value="solid">Solid</option>
            </select>
          </div>
        </>
      )}

      {/* Stroke Style */}
      <div className="mb-4">
        <label className="text-xs font-medium text-neutral-600 mb-1 block">
          Stroke Style
        </label>
        <select
          value={strokeStyle}
          onChange={(e) => handleChange("strokeStyle", e.target.value)}
          className="w-full px-2 py-1.5 text-xs border border-neutral-300 rounded"
        >
          <option value="solid">Solid</option>
          <option value="dashed">Dashed</option>
          <option value="dotted">Dotted</option>
        </select>
      </div>

      {/* Stroke Width */}
      <div className="mb-4">
        <label className="text-xs font-medium text-neutral-600 mb-1 flex justify-between">
          <span>Stroke Width</span>
          <span className="font-normal text-neutral-500">{strokeWidth}px</span>
        </label>
        <input
          type="range"
          min="1"
          max="20"
          step="1"
          value={strokeWidth}
          onChange={(e) => handleChange("strokeWidth", Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Roughness */}
      <div className="mb-4">
        <label className="text-xs font-medium text-neutral-600 mb-1 flex justify-between">
          <span>Roughness</span>
          <span className="font-normal text-neutral-500">{roughness.toFixed(1)}</span>
        </label>
        <input
          type="range"
          min="0"
          max="3"
          step="0.1"
          value={roughness}
          onChange={(e) => handleChange("roughness", Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Opacity */}
      <div className="mb-4">
        <label className="text-xs font-medium text-neutral-600 mb-1 flex justify-between">
          <span>Opacity</span>
          <span className="font-normal text-neutral-500">{Math.round(opacity * 100)}%</span>
        </label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={opacity}
          onChange={(e) => handleChange("opacity", Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Text Properties */}
      {selectedElements.every((el) => el.type === "text" || el.type === "note") && (
        <>
          <div className="mb-4 pt-4 border-t border-neutral-200">
            <label className="text-xs font-medium text-neutral-600 mb-1 flex justify-between">
              <span>Font Size</span>
              <span className="font-normal text-neutral-500">{getCommonProperty("fontSize") || 20}px</span>
            </label>
            <input
              type="range"
              min="12"
              max="72"
              step="2"
              value={getCommonProperty("fontSize") || 20}
              onChange={(e) => handleChange("fontSize", Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="mb-4">
            <label className="text-xs font-medium text-neutral-600 mb-1 block">
              Font Family
            </label>
            <select
              value={getCommonProperty("fontFamily") || "Arial"}
              onChange={(e) => handleChange("fontFamily", e.target.value)}
              className="w-full px-2 py-1.5 text-xs border border-neutral-300 rounded"
            >
              <option value="Arial">Arial</option>
              <option value="Helvetica">Helvetica</option>
              <option value="Georgia">Georgia</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Courier New">Courier New</option>
              <option value="Verdana">Verdana</option>
            </select>
          </div>

          {selectedElements.every((el) => el.type === "text") && (
            <div className="mb-4">
              <label className="text-xs font-medium text-neutral-600 mb-1 block">
                Text Align
              </label>
              <div className="flex gap-1">
                <button
                  onClick={() => handleChange("textAlign", "left")}
                  className={`flex-1 px-2 py-1.5 text-xs rounded transition-colors ${
                    getCommonProperty("textAlign") === "left"
                      ? "bg-blue-100 text-blue-600"
                      : "bg-neutral-100 hover:bg-neutral-200"
                  }`}
                >
                  Left
                </button>
                <button
                  onClick={() => handleChange("textAlign", "center")}
                  className={`flex-1 px-2 py-1.5 text-xs rounded transition-colors ${
                    getCommonProperty("textAlign") === "center"
                      ? "bg-blue-100 text-blue-600"
                      : "bg-neutral-100 hover:bg-neutral-200"
                  }`}
                >
                  Center
                </button>
                <button
                  onClick={() => handleChange("textAlign", "right")}
                  className={`flex-1 px-2 py-1.5 text-xs rounded transition-colors ${
                    getCommonProperty("textAlign") === "right"
                      ? "bg-blue-100 text-blue-600"
                      : "bg-neutral-100 hover:bg-neutral-200"
                  }`}
                >
                  Right
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Layer Ordering - Only for single selection */}
      {selectedElements.length === 1 && (
        <div className="pt-4 border-t border-neutral-200">
          <label className="text-xs font-medium text-neutral-600 mb-2 block">
            Layer Order
          </label>
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => handleLayerChange("front")}
              className="px-2 py-1.5 text-xs bg-neutral-100 hover:bg-neutral-200 rounded transition-colors"
            >
              To Front
            </button>
            <button
              onClick={() => handleLayerChange("back")}
              className="px-2 py-1.5 text-xs bg-neutral-100 hover:bg-neutral-200 rounded transition-colors"
            >
              To Back
            </button>
            <button
              onClick={() => handleLayerChange("forward")}
              className="px-2 py-1.5 text-xs bg-neutral-100 hover:bg-neutral-200 rounded transition-colors"
            >
              Forward
            </button>
            <button
              onClick={() => handleLayerChange("backward")}
              className="px-2 py-1.5 text-xs bg-neutral-100 hover:bg-neutral-200 rounded transition-colors"
            >
              Backward
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
