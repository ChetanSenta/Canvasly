// @ts-nocheck

"use client";

import { useState, useEffect } from "react";
import { useCanvasStore } from "@/lib/store/canvasStore";
import {
  LibraryItem,
  LibraryCategory,
  getPreBuiltLibraries,
  loadCustomLibrary,
  saveLibraryItem,
  deleteLibraryItem,
} from "@/lib/library";
import { nanoid } from "nanoid";
import {
  Library,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

export default function LibraryPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(["flowchart"])
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [customLibrary, setCustomLibrary] = useState<LibraryItem[]>([]);
  const { shapes, selectedIds, addShape, saveToHistory } = useCanvasStore();

  // Load custom library on mount
  useEffect(() => {
    setCustomLibrary(loadCustomLibrary());
  }, []);

  // Toggle category expansion
  const toggleCategory = (categoryId: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  };

  // Save selected shapes to library
  const handleSaveToLibrary = () => {
    if (selectedIds.length === 0) {
      alert("Please select shapes to save to library");
      return;
    }

    const name = prompt("Enter a name for this library item:");
    if (!name) return;

    const selectedShapes = shapes.filter((s) => selectedIds.includes(s.id));

    // Calculate bounding box
    const minX = Math.min(...selectedShapes.map((s) => s.x));
    const minY = Math.min(...selectedShapes.map((s) => s.y));

    // Normalize shapes to start at 0,0
    const normalizedShapes = selectedShapes.map((shape) => ({
      ...shape,
      id: "temp",
      x: shape.x - minX,
      y: shape.y - minY,
    }));

    const item: LibraryItem = {
      id: nanoid(),
      name,
      category: "Custom",
      tags: ["custom"],
      shapes: normalizedShapes,
      createdAt: new Date().toISOString(),
      isCustom: true,
    };

    if (saveLibraryItem(item)) {
      setCustomLibrary(loadCustomLibrary());
      alert("Saved to library!");
    }
  };

  // Add library item to canvas
  const handleAddToCanvas = (item: LibraryItem) => {
    saveToHistory();

    // Add shapes at a default position (center of viewport)
    const offsetX = 100;
    const offsetY = 100;

    item.shapes.forEach((shape) => {
      addShape({
        ...shape,
        x: shape.x + offsetX,
        y: shape.y + offsetY,
      });
    });
  };

  // Delete custom library item
  const handleDeleteItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Delete this library item?")) {
      if (deleteLibraryItem(id)) {
        setCustomLibrary(loadCustomLibrary());
      }
    }
  };

  // Get all categories including custom
  const allCategories: LibraryCategory[] = [
    ...(customLibrary.length > 0
      ? [{ id: "custom", name: "My Library", items: customLibrary }]
      : []),
    ...getPreBuiltLibraries(),
  ];

  // Filter items based on search
  const filteredCategories = allCategories
    .map((category) => ({
      ...category,
      items: category.items.filter(
        (item) =>
          item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()))
      ),
    }))
    .filter((category) => category.items.length > 0);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed left-4 bottom-20 z-20 bg-white rounded-xl shadow-lg border border-neutral-200 p-3 hover:bg-neutral-50 transition-colors"
        title="Open Library"
      >
        <Library className="w-5 h-5 text-neutral-700" />
      </button>
    );
  }

  return (
    <div className="fixed left-4 bottom-20 z-20 bg-white rounded-xl shadow-lg border border-neutral-200 w-80 max-h-[600px] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-neutral-200">
        <div className="flex items-center gap-2">
          <Library className="w-5 h-5 text-neutral-700" />
          <h3 className="font-semibold text-sm">Shape Library</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleSaveToLibrary}
            className="p-1.5 hover:bg-neutral-100 rounded transition-colors"
            title="Save Selection to Library"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1.5 hover:bg-neutral-100 rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-3 border-b border-neutral-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search shapes..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Categories and Items */}
      <div className="flex-1 overflow-y-auto p-2">
        {filteredCategories.map((category) => (
          <div key={category.id} className="mb-2">
            {/* Category Header */}
            <button
              onClick={() => toggleCategory(category.id)}
              className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-neutral-100 rounded transition-colors"
            >
              {expandedCategories.has(category.id) ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
              <span className="text-sm font-medium">{category.name}</span>
              <span className="text-xs text-neutral-500">({category.items.length})</span>
            </button>

            {/* Category Items */}
            {expandedCategories.has(category.id) && (
              <div className="mt-1 space-y-1">
                {category.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleAddToCanvas(item)}
                    className="w-full flex items-center justify-between gap-2 p-2 pl-8 hover:bg-blue-50 rounded transition-colors group"
                  >
                    <div className="flex-1 text-left">
                      <div className="text-sm text-neutral-700">{item.name}</div>
                      {item.description && (
                        <div className="text-xs text-neutral-500">{item.description}</div>
                      )}
                    </div>
                    {item.isCustom && (
                      <button
                        onClick={(e) => handleDeleteItem(item.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 rounded transition-all"
                      >
                        <Trash2 className="w-3 h-3 text-red-600" />
                      </button>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {filteredCategories.length === 0 && (
          <div className="text-center py-8 text-sm text-neutral-500">
            No shapes found
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-neutral-200 text-xs text-neutral-500">
        Click a shape to add it to canvas
      </div>
    </div>
  );
}
