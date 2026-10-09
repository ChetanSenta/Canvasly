import { Shape } from "@/lib/store/canvasStore";

export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  thumbnail?: string;
  shapes: Shape[];
  defaultZoom?: number;
  defaultPanOffset?: { x: number; y: number };
}

// Brainstorming template
export const brainstormingTemplate: Template = {
  id: "brainstorming",
  name: "Brainstorming",
  description: "Mind map with sticky notes",
  category: "Productivity",
  shapes: [
    {
      id: "center",
      type: "circle",
      x: 400,
      y: 300,
      width: 150,
      height: 150,
      fill: "#FFE082",
      stroke: "#F57C00",
      strokeWidth: 3,
      rotation: 0,
    },
    {
      id: "sticky1",
      type: "sticky",
      x: 200,
      y: 100,
      width: 150,
      height: 150,
      fill: "#FFCDD2",
      stroke: "#333",
      strokeWidth: 1,
      rotation: 0,
      text: "Idea 1",
      fontSize: 16,
      fontFamily: "Arial",
      stickyColor: "#FFCDD2",
    },
    {
      id: "sticky2",
      type: "sticky",
      x: 600,
      y: 100,
      width: 150,
      height: 150,
      fill: "#C5E1A5",
      stroke: "#333",
      strokeWidth: 1,
      rotation: 0,
      text: "Idea 2",
      fontSize: 16,
      fontFamily: "Arial",
      stickyColor: "#C5E1A5",
    },
    {
      id: "sticky3",
      type: "sticky",
      x: 200,
      y: 450,
      width: 150,
      height: 150,
      fill: "#B3E5FC",
      stroke: "#333",
      strokeWidth: 1,
      rotation: 0,
      text: "Idea 3",
      fontSize: 16,
      fontFamily: "Arial",
      stickyColor: "#B3E5FC",
    },
    {
      id: "sticky4",
      type: "sticky",
      x: 600,
      y: 450,
      width: 150,
      height: 150,
      fill: "#E1BEE7",
      stroke: "#333",
      strokeWidth: 1,
      rotation: 0,
      text: "Idea 4",
      fontSize: 16,
      fontFamily: "Arial",
      stickyColor: "#E1BEE7",
    },
  ],
  defaultZoom: 1,
  defaultPanOffset: { x: 0, y: 0 },
};

// System design template
export const systemDesignTemplate: Template = {
  id: "system-design",
  name: "System Design",
  description: "Architecture diagram",
  category: "Engineering",
  shapes: [
    {
      id: "client",
      type: "rectangle",
      x: 100,
      y: 200,
      width: 120,
      height: 80,
      fill: "#BBDEFB",
      stroke: "#1976D2",
      strokeWidth: 2,
      rotation: 0,
    },
    {
      id: "server",
      type: "rectangle",
      x: 400,
      y: 200,
      width: 120,
      height: 80,
      fill: "#C8E6C9",
      stroke: "#388E3C",
      strokeWidth: 2,
      rotation: 0,
    },
    {
      id: "database",
      type: "rectangle",
      x: 700,
      y: 200,
      width: 120,
      height: 80,
      fill: "#FFECB3",
      stroke: "#F57C00",
      strokeWidth: 2,
      rotation: 0,
    },
    {
      id: "arrow1",
      type: "arrow",
      x: 220,
      y: 240,
      width: 180,
      height: 0,
      fill: "",
      stroke: "#333",
      strokeWidth: 2,
      rotation: 0,
      points: [0, 0, 180, 0],
      arrowEnd: true,
    },
    {
      id: "arrow2",
      type: "arrow",
      x: 520,
      y: 240,
      width: 180,
      height: 0,
      fill: "",
      stroke: "#333",
      strokeWidth: 2,
      rotation: 0,
      points: [0, 0, 180, 0],
      arrowEnd: true,
    },
  ],
  defaultZoom: 1,
  defaultPanOffset: { x: 0, y: 0 },
};

// Flowchart template
export const flowchartTemplate: Template = {
  id: "flowchart",
  name: "Flowchart",
  description: "Process flow diagram",
  category: "Process",
  shapes: [
    {
      id: "start",
      type: "circle",
      x: 400,
      y: 50,
      width: 120,
      height: 60,
      fill: "#C8E6C9",
      stroke: "#388E3C",
      strokeWidth: 2,
      rotation: 0,
    },
    {
      id: "process1",
      type: "rectangle",
      x: 350,
      y: 150,
      width: 120,
      height: 60,
      fill: "#BBDEFB",
      stroke: "#1976D2",
      strokeWidth: 2,
      rotation: 0,
    },
    {
      id: "decision",
      type: "rectangle",
      x: 360,
      y: 260,
      width: 80,
      height: 80,
      fill: "#FFF9C4",
      stroke: "#F57C00",
      strokeWidth: 2,
      rotation: 45,
    },
    {
      id: "end",
      type: "circle",
      x: 400,
      y: 400,
      width: 120,
      height: 60,
      fill: "#FFCDD2",
      stroke: "#D32F2F",
      strokeWidth: 2,
      rotation: 0,
    },
  ],
  defaultZoom: 1,
  defaultPanOffset: { x: 0, y: 0 },
};

// Wireframe template
export const wireframeTemplate: Template = {
  id: "wireframe",
  name: "Wireframe",
  description: "UI mockup",
  category: "Design",
  shapes: [
    {
      id: "header",
      type: "rectangle",
      x: 100,
      y: 50,
      width: 700,
      height: 60,
      fill: "#E0E0E0",
      stroke: "#757575",
      strokeWidth: 2,
      rotation: 0,
    },
    {
      id: "sidebar",
      type: "rectangle",
      x: 100,
      y: 130,
      width: 150,
      height: 400,
      fill: "#F5F5F5",
      stroke: "#757575",
      strokeWidth: 2,
      rotation: 0,
    },
    {
      id: "content",
      type: "rectangle",
      x: 270,
      y: 130,
      width: 530,
      height: 400,
      fill: "#FFFFFF",
      stroke: "#757575",
      strokeWidth: 2,
      rotation: 0,
    },
  ],
  defaultZoom: 1,
  defaultPanOffset: { x: 0, y: 0 },
};

// Get all templates
export const getAllTemplates = (): Template[] => {
  return [
    brainstormingTemplate,
    systemDesignTemplate,
    flowchartTemplate,
    wireframeTemplate,
  ];
};

// Get templates by category
export const getTemplatesByCategory = (category: string): Template[] => {
  return getAllTemplates().filter((t) => t.category === category);
};
