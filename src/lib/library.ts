import { Shape } from "@/lib/store/canvasStore";

// Library item interface
export interface LibraryItem {
  id: string;
  name: string;
  description?: string;
  category: string;
  tags: string[];
  shapes: Shape[];
  thumbnail?: string;
  createdAt: string;
  isCustom: boolean;
}

// Library category
export interface LibraryCategory {
  id: string;
  name: string;
  icon?: string;
  items: LibraryItem[];
}

// Storage key for custom library
const CUSTOM_LIBRARY_KEY = "liveboard_custom_library";

// Save custom library item
export const saveLibraryItem = (item: LibraryItem): boolean => {
  try {
    const library = loadCustomLibrary();
    library.push(item);
    localStorage.setItem(CUSTOM_LIBRARY_KEY, JSON.stringify(library));
    return true;
  } catch (error) {
    console.error("Failed to save library item:", error);
    return false;
  }
};

// Load custom library
export const loadCustomLibrary = (): LibraryItem[] => {
  try {
    const stored = localStorage.getItem(CUSTOM_LIBRARY_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error("Failed to load custom library:", error);
    return [];
  }
};

// Delete library item
export const deleteLibraryItem = (id: string): boolean => {
  try {
    const library = loadCustomLibrary();
    const filtered = library.filter((item) => item.id !== id);
    localStorage.setItem(CUSTOM_LIBRARY_KEY, JSON.stringify(filtered));
    return true;
  } catch (error) {
    console.error("Failed to delete library item:", error);
    return false;
  }
};

// Pre-built flowchart shapes
export const flowchartShapes: LibraryItem[] = [
  {
    id: "flowchart-process",
    name: "Process",
    description: "A process or action step",
    category: "Flowchart",
    tags: ["flowchart", "process", "rectangle"],
    shapes: [
      {
        id: "temp",
        type: "rectangle",
        x: 0,
        y: 0,
        width: 120,
        height: 60,
        fill: "#E3F2FD",
        stroke: "#1976D2",
        strokeWidth: 2,
        rotation: 0,
      },
    ],
    createdAt: new Date().toISOString(),
    isCustom: false,
  },
  {
    id: "flowchart-decision",
    name: "Decision",
    description: "A decision point",
    category: "Flowchart",
    tags: ["flowchart", "decision", "diamond"],
    shapes: [
      {
        id: "temp",
        type: "rectangle",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        fill: "#FFF9C4",
        stroke: "#F57F17",
        strokeWidth: 2,
        rotation: 45,
      },
    ],
    createdAt: new Date().toISOString(),
    isCustom: false,
  },
  {
    id: "flowchart-start-end",
    name: "Start/End",
    description: "Start or end point",
    category: "Flowchart",
    tags: ["flowchart", "start", "end", "oval"],
    shapes: [
      {
        id: "temp",
        type: "circle",
        x: 60,
        y: 30,
        width: 120,
        height: 60,
        fill: "#C8E6C9",
        stroke: "#388E3C",
        strokeWidth: 2,
        rotation: 0,
      },
    ],
    createdAt: new Date().toISOString(),
    isCustom: false,
  },
];

// Pre-built UML shapes
export const umlShapes: LibraryItem[] = [
  {
    id: "uml-class",
    name: "Class",
    description: "UML class box",
    category: "UML",
    tags: ["uml", "class", "diagram"],
    shapes: [
      {
        id: "temp1",
        type: "rectangle",
        x: 0,
        y: 0,
        width: 150,
        height: 120,
        fill: "#FFFFFF",
        stroke: "#333333",
        strokeWidth: 2,
        rotation: 0,
      },
      {
        id: "temp2",
        type: "line",
        x: 0,
        y: 40,
        width: 150,
        height: 0,
        fill: "",
        stroke: "#333333",
        strokeWidth: 2,
        rotation: 0,
        points: [0, 0, 150, 0],
      },
      {
        id: "temp3",
        type: "line",
        x: 0,
        y: 80,
        width: 150,
        height: 0,
        fill: "",
        stroke: "#333333",
        strokeWidth: 2,
        rotation: 0,
        points: [0, 0, 150, 0],
      },
    ],
    createdAt: new Date().toISOString(),
    isCustom: false,
  },
];

// Pre-built wireframe shapes
export const wireframeShapes: LibraryItem[] = [
  {
    id: "wireframe-button",
    name: "Button",
    description: "UI button",
    category: "Wireframe",
    tags: ["wireframe", "ui", "button"],
    shapes: [
      {
        id: "temp",
        type: "rectangle",
        x: 0,
        y: 0,
        width: 100,
        height: 40,
        fill: "#2196F3",
        stroke: "#1976D2",
        strokeWidth: 2,
        rotation: 0,
      },
    ],
    createdAt: new Date().toISOString(),
    isCustom: false,
  },
  {
    id: "wireframe-input",
    name: "Input Field",
    description: "Text input field",
    category: "Wireframe",
    tags: ["wireframe", "ui", "input", "textbox"],
    shapes: [
      {
        id: "temp",
        type: "rectangle",
        x: 0,
        y: 0,
        width: 200,
        height: 40,
        fill: "#FFFFFF",
        stroke: "#BDBDBD",
        strokeWidth: 2,
        rotation: 0,
      },
    ],
    createdAt: new Date().toISOString(),
    isCustom: false,
  },
];

// Get all pre-built libraries
export const getPreBuiltLibraries = (): LibraryCategory[] => {
  return [
    {
      id: "flowchart",
      name: "Flowchart",
      items: flowchartShapes,
    },
    {
      id: "uml",
      name: "UML",
      items: umlShapes,
    },
    {
      id: "wireframe",
      name: "Wireframe",
      items: wireframeShapes,
    },
  ];
};
