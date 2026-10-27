import type { ComponentType } from "react";
import {
  Box,
  Cloud,
  Database,
  Globe,
  Layers,
  Radio,
  Server,
  Shield,
  Workflow,
} from "lucide-react";
import type { CanvasAdapter, LibElement } from "./types";
import { insertShape } from "./insert";

export type DeveloperCategory = "Architecture" | "Database" | "Infrastructure" | "DevOps" | "Security";

export interface DeveloperComponent {
  id: string;
  name: string;
  category: DeveloperCategory;
  description: string;
  icon: ComponentType<{ className?: string }>;
  color: string;
  fill: string;
  shape: string;
  width: number;
  height: number;
  text: string;
}

export const DEVELOPER_COMPONENTS: DeveloperComponent[] = [
  { id: "api-server", name: "API Server", category: "Architecture", description: "Application service", icon: Server, color: "#2563eb", fill: "#dbeafe", shape: "server", width: 180, height: 82, text: "API Server" },
  { id: "api-gateway", name: "API Gateway", category: "Architecture", description: "Traffic entry point", icon: Layers, color: "#7c3aed", fill: "#ede9fe", shape: "hexagon", width: 180, height: 82, text: "API Gateway" },
  { id: "load-balancer", name: "Load Balancer", category: "Architecture", description: "Distributes requests", icon: Radio, color: "#0284c7", fill: "#e0f2fe", shape: "hexagon", width: 180, height: 82, text: "Load Balancer" },
  { id: "microservice", name: "Microservice Node", category: "Architecture", description: "Independent service", icon: Workflow, color: "#059669", fill: "#d1fae5", shape: "roundedRect", width: 180, height: 82, text: "Microservice" },
  { id: "client-app", name: "Client Browser / App", category: "Architecture", description: "Web or mobile client", icon: Globe, color: "#2563eb", fill: "#dbeafe", shape: "browser", width: 180, height: 82, text: "Client App" },
  { id: "database-table", name: "Database Table", category: "Database", description: "Relational table", icon: Database, color: "#4f46e5", fill: "#e0e7ff", shape: "rectangle", width: 220, height: 120, text: "users\nid · INT\nname · VARCHAR(255)\ncreated_at · TIMESTAMP" },
  { id: "sql-database", name: "SQL Database", category: "Database", description: "PostgreSQL / MySQL", icon: Database, color: "#0284c7", fill: "#e0f2fe", shape: "cylinder", width: 170, height: 110, text: "SQL Database" },
  { id: "redis-cache", name: "Redis Cache", category: "Database", description: "In-memory cache", icon: Database, color: "#dc2626", fill: "#fee2e2", shape: "cylinder", width: 170, height: 110, text: "Redis Cache" },
  { id: "object-storage", name: "Object Storage", category: "Infrastructure", description: "S3-compatible bucket", icon: Box, color: "#d97706", fill: "#fef3c7", shape: "cube", width: 170, height: 110, text: "Object Storage" },
  { id: "cloud-network", name: "Cloud Network / VPC", category: "Infrastructure", description: "Private network boundary", icon: Cloud, color: "#4f46e5", fill: "#e0e7ff", shape: "cloud", width: 190, height: 100, text: "Cloud Network" },
  { id: "deployment", name: "Deployment", category: "DevOps", description: "Release pipeline", icon: Workflow, color: "#0891b2", fill: "#cffafe", shape: "roundedRect", width: 180, height: 82, text: "Deployment" },
  { id: "auth-service", name: "Auth Service", category: "Security", description: "Identity and access", icon: Shield, color: "#be123c", fill: "#ffe4e6", shape: "shield", width: 150, height: 110, text: "Auth Service" },
];

export function insertDeveloperComponent(adapter: CanvasAdapter, component: DeveloperComponent): string[] {
  const center = adapter.getViewportCenter();
  const element: LibElement = {
    id: `${component.id}_${Date.now().toString(36)}`,
    type: "shape",
    shape: component.shape,
    x: center.x - component.width / 2,
    y: center.y - component.height / 2,
    w: component.width,
    h: component.height,
    text: component.text,
    fontSize: 15,
    align: "center",
    valign: "middle",
    stroke: component.color,
    fill: component.fill,
    strokeWidth: 2,
    dash: "solid",
    opacity: 1,
    sloppiness: 0,
  };
  const ids = adapter.addElements([element]);
  adapter.selectElements(ids);
  return ids;
}

export function insertDeveloperShape(adapter: CanvasAdapter, component: DeveloperComponent): string[] {
  if (component.shape === "rectangle" || component.shape === "roundedRect") {
    return insertShape(adapter, component.shape);
  }
  return insertDeveloperComponent(adapter, component);
}
