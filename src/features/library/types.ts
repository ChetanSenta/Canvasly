/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 1: types
   ===================================================================== */

export type Pt = { x: number; y: number };
export type Dash = "solid" | "dashed" | "dotted";
export type Cap = "none" | "arrow" | "triangle" | "dot" | "bar" | "crow";
export type Side = "t" | "r" | "b" | "l";

export interface LibElement {
  id: string;
  type: "shape" | "text" | "arrow" | "line";
  shape?: string;
  x: number; y: number; w: number; h: number;
  text?: string;
  fontSize?: number;
  lineHeight?: number;
  align?: "left" | "center";
  valign?: "middle" | "top";
  textColor?: string;
  stroke?: string; fill?: string; strokeWidth?: number;
  dash?: Dash; opacity?: number;
  /** Diagram shapes render crisp (solid fill) regardless of tool settings. */
  sloppiness?: 0 | 1 | 2;
  // arrows / lines (absolute world coordinates)
  points?: Pt[];
  startId?: string; endId?: string;
  startCap?: Cap; endCap?: Cap;
  route?: "straight" | "elbow";
  sa?: Side; sb?: Side; fixed?: boolean;
  groupId?: string;
}

export interface Style {
  stroke: string;
  fill: string;
  strokeWidth: number;
  dash: Dash;
  opacity: number;
  sloppiness?: 0 | 1 | 2;
}
export const DEFAULT_STYLE: Style = {
  stroke: "#1e293b",
  fill: "transparent",
  strokeWidth: 2,
  dash: "solid",
  opacity: 1,
  sloppiness: 0,
};

let _n = 0;
export const uid = (p = "el") => `${p}_${Date.now().toString(36)}_${(_n++).toString(36)}`;

/** The only app-specific surface. Implement against your real store. */
export interface CanvasAdapter {
  getViewportCenter(): Pt;                       // world coords
  getStyle(): Style;                             // current Tool Settings
  /** Add ALL elements as ONE history step + sync to collaborators. Returns new ids. */
  addElements(els: LibElement[]): string[];
  selectElements(ids: string[]): void;
  zoomToFit?(els: LibElement[]): void;
}
