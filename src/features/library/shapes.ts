/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 2: shape registry
   ===================================================================== */

export type Category = "Basic" | "Arrows" | "Flowchart" | "Symbols" | "Architecture" | "UML";
export interface ShapeDef {
  id: string; name: string; category: Category;
  path: (w: number, h: number) => string;
  ratio: number;            // default width / height when inserted
  strokeOnly?: boolean;     // never filled (e.g. stick figure)
}

const f = (n: number) => +n.toFixed(2);
const poly = (pts: [number, number][]) => (w: number, h: number) =>
  "M" + pts.map(([x, y]) => `${f(x * w)} ${f(y * h)}`).join(" L") + " Z";
/** Scale a unit-square path (absolute M/L/Q/C/T/Z with coordinate pairs only). */
const unit = (d: string) => (w: number, h: number) => {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) => String(f(parseFloat(n) * (i++ % 2 === 0 ? w : h))));
};
const regular = (n: number, rot = -Math.PI / 2) =>
  poly(Array.from({ length: n }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / n;
    return [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)] as [number, number];
  }));
const star = (n: number, inner = 0.42) =>
  poly(Array.from({ length: n * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const r = i % 2 ? inner : 1;
    return [0.5 + 0.5 * r * Math.cos(a), 0.5 + 0.5 * r * Math.sin(a)] as [number, number];
  }));
const circle = (cx: number, cy: number, r: number) =>
  `M${f(cx - r)} ${f(cy)}A${r} ${r} 0 1 0 ${f(cx + r)} ${f(cy)}A${r} ${r} 0 1 0 ${f(cx - r)} ${f(cy)}Z`;

const S = (
  id: string, name: string, category: Category,
  path: (w: number, h: number) => string,
  x: { ratio?: number; strokeOnly?: boolean } = {}
): ShapeDef => ({ id, name, category, path, ratio: x.ratio ?? 1, strokeOnly: x.strokeOnly });

export const SHAPES: ShapeDef[] = [
  // Basic
  S("rectangle", "Rectangle", "Basic", (w, h) => `M0 0H${f(w)}V${f(h)}H0Z`, { ratio: 1.5 }),
  S("roundedRect", "Rounded rectangle", "Basic", (w, h) => {
    const r = f(Math.min(14, w / 4, h / 4));
    return `M${r} 0H${f(w - r)}Q${f(w)} 0 ${f(w)} ${r}V${f(h - r)}Q${f(w)} ${f(h)} ${f(w - r)} ${f(h)}H${r}Q0 ${f(h)} 0 ${f(h - r)}V${r}Q0 0 ${r} 0Z`;
  }, { ratio: 1.5 }),
  S("ellipse", "Ellipse / circle", "Basic", (w, h) =>
    `M0 ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 1 0 ${f(w)} ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 1 0 0 ${f(h / 2)}Z`, { ratio: 1.4 }),
  S("diamond", "Diamond", "Basic", poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]), { ratio: 1.3 }),
  S("triangle", "Triangle", "Basic", poly([[0.5, 0], [1, 1], [0, 1]])),
  S("rightTriangle", "Right triangle", "Basic", poly([[0, 0], [1, 1], [0, 1]])),
  S("parallelogram", "Parallelogram", "Basic", poly([[0.2, 0], [1, 0], [0.8, 1], [0, 1]]), { ratio: 1.6 }),
  S("trapezoid", "Trapezoid", "Basic", poly([[0.2, 0], [0.8, 0], [1, 1], [0, 1]]), { ratio: 1.5 }),
  S("pentagon", "Pentagon", "Basic", regular(5)),
  S("hexagon", "Hexagon", "Basic", poly([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]]), { ratio: 1.15 }),
  S("octagon", "Octagon", "Basic", poly([[0.29, 0], [0.71, 0], [1, 0.29], [1, 0.71], [0.71, 1], [0.29, 1], [0, 0.71], [0, 0.29]])),
  S("star5", "Star", "Basic", star(5)),
  S("star6", "Hexagram", "Basic", star(6, 0.55)),
  S("cross", "Cross", "Basic", poly([[0.33, 0], [0.67, 0], [0.67, 0.33], [1, 0.33], [1, 0.67], [0.67, 0.67], [0.67, 1], [0.33, 1], [0.33, 0.67], [0, 0.67], [0, 0.33], [0.33, 0.33]])),
  S("frame", "Frame / container", "Basic", (w, h) => {
    const hh = f(Math.min(28, h / 3));
    return `M0 0H${f(w)}V${f(h)}H0Z M0 ${hh}H${f(w)}`;
  }, { ratio: 1.4 }),

  // Arrows
  S("arrowRight", "Block arrow →", "Arrows", poly([[0, 0.3], [0.6, 0.3], [0.6, 0], [1, 0.5], [0.6, 1], [0.6, 0.7], [0, 0.7]]), { ratio: 1.6 }),
  S("arrowLeft", "Block arrow ←", "Arrows", poly([[1, 0.3], [0.4, 0.3], [0.4, 0], [0, 0.5], [0.4, 1], [0.4, 0.7], [1, 0.7]]), { ratio: 1.6 }),
  S("arrowUp", "Block arrow ↑", "Arrows", poly([[0.3, 1], [0.3, 0.4], [0, 0.4], [0.5, 0], [1, 0.4], [0.7, 0.4], [0.7, 1]]), { ratio: 0.7 }),
  S("arrowDown", "Block arrow ↓", "Arrows", poly([[0.3, 0], [0.3, 0.6], [0, 0.6], [0.5, 1], [1, 0.6], [0.7, 0.6], [0.7, 0]]), { ratio: 0.7 }),
  S("doubleArrow", "Double arrow", "Arrows", poly([[0, 0.5], [0.25, 0], [0.25, 0.3], [0.75, 0.3], [0.75, 0], [1, 0.5], [0.75, 1], [0.75, 0.7], [0.25, 0.7], [0.25, 1]]), { ratio: 1.8 }),
  S("chevron", "Chevron", "Arrows", poly([[0, 0], [0.7, 0], [1, 0.5], [0.7, 1], [0, 1], [0.3, 0.5]]), { ratio: 1.4 }),
  S("homePlate", "Pentagon arrow", "Arrows", poly([[0, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0, 1]]), { ratio: 1.8 }),

  // Flowchart (diamond = decision, parallelogram = input/output, rectangle = process)
  S("terminator", "Start / End", "Flowchart", (w, h) => {
    const r = f(h / 2);
    return `M${r} 0H${f(w - h / 2)}A${r} ${r} 0 0 1 ${f(w - h / 2)} ${f(h)}H${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  }, { ratio: 2.4 }),
  S("predefined", "Predefined process", "Flowchart", (w, h) =>
    `M0 0H${f(w)}V${f(h)}H0Z M${f(w * 0.12)} 0V${f(h)} M${f(w * 0.88)} 0V${f(h)}`, { ratio: 1.6 }),
  S("manualInput", "Manual input", "Flowchart", poly([[0, 0.2], [1, 0], [1, 1], [0, 1]]), { ratio: 1.6 }),
  S("delay", "Delay", "Flowchart", (w, h) =>
    `M0 0H${f(w - h / 2)}A${f(h / 2)} ${f(h / 2)} 0 0 1 ${f(w - h / 2)} ${f(h)}H0Z`, { ratio: 1.6 }),
  S("display", "Display", "Flowchart", unit("M 0 .5 L .15 0 L .85 0 Q 1 0 1 .5 Q 1 1 .85 1 L .15 1 Z"), { ratio: 1.6 }),
  S("document", "Document", "Flowchart", unit("M 0 0 L 1 0 L 1 .86 Q .75 .74 .5 .86 T 0 .86 Z"), { ratio: 1.4 }),

  // Symbols
  S("heart", "Heart", "Symbols", unit("M .5 1 C .1 .65 0 .45 0 .28 C 0 .1 .15 0 .3 0 C .4 0 .47 .06 .5 .14 C .53 .06 .6 0 .7 0 C .85 0 1 .1 1 .28 C 1 .45 .9 .65 .5 1 Z")),
  S("cloud", "Cloud", "Symbols", unit("M .25 .95 C .1 .95 0 .82 0 .65 C 0 .48 .12 .4 .26 .41 C .28 .18 .42 0 .58 0 C .74 0 .85 .14 .87 .33 C .95 .34 1 .45 1 .62 C 1 .82 .9 .95 .75 .95 Z"), { ratio: 1.5 }),
  S("moon", "Crescent", "Symbols", unit("M .7 0 C .3 0 0 .22 0 .5 C 0 .78 .3 1 .7 1 C .45 .85 .35 .7 .35 .5 C .35 .3 .45 .15 .7 0 Z"), { ratio: 0.8 }),
  S("lightning", "Lightning", "Symbols", poly([[0.6, 0], [0.15, 0.55], [0.45, 0.55], [0.35, 1], [0.85, 0.4], [0.55, 0.4]]), { ratio: 0.7 }),
  S("shield", "Shield", "Symbols", unit("M .5 0 L 1 .15 L 1 .5 C 1 .8 .75 .95 .5 1 C .25 .95 0 .8 0 .5 L 0 .15 Z"), { ratio: 0.85 }),
  S("banner", "Banner", "Symbols", poly([[0, 0], [1, 0], [0.88, 0.5], [1, 1], [0, 1], [0.12, 0.5]]), { ratio: 2 }),
  S("speech", "Speech bubble", "Symbols", (w, h) => {
    const bh = h * 0.8, r = Math.min(12, w / 4, bh / 4);
    return `M${f(r)} 0H${f(w - r)}Q${f(w)} 0 ${f(w)} ${f(r)}V${f(bh - r)}Q${f(w)} ${f(bh)} ${f(w - r)} ${f(bh)}H${f(w * 0.35)}L${f(w * 0.2)} ${f(h)}L${f(w * 0.25)} ${f(bh)}H${f(r)}Q0 ${f(bh)} 0 ${f(bh - r)}V${f(r)}Q0 0 ${f(r)} 0Z`;
  }, { ratio: 1.4 }),

  // Architecture
  S("cylinder", "Database", "Architecture", (w, h) => {
    const ry = f(Math.min(h * 0.14, 24)), rx = f(w / 2);
    return `M0 ${ry}A${rx} ${ry} 0 0 1 ${f(w)} ${ry}V${f(h - ry)}A${rx} ${ry} 0 0 1 0 ${f(h - ry)}Z M0 ${ry}A${rx} ${ry} 0 0 0 ${f(w)} ${ry}`;
  }, { ratio: 0.8 }),
  S("queue", "Queue", "Architecture", (w, h) => {
    const r = f(Math.min(w * 0.12, 24)), ry = f(h / 2);
    return `M${r} 0H${f(w - r)}A${r} ${ry} 0 0 1 ${f(w - r)} ${f(h)}H${r}A${r} ${ry} 0 0 1 ${r} 0Z M${f(w - r)} 0A${r} ${ry} 0 0 0 ${f(w - r)} ${f(h)}`;
  }, { ratio: 2.4 }),
  S("server", "Server", "Architecture", (w, h) =>
    `M0 0H${f(w)}V${f(h)}H0Z M0 ${f(h / 3)}H${f(w)} M0 ${f((2 * h) / 3)}H${f(w)}`, { ratio: 1.4 }),
  S("cube", "Cube / storage", "Architecture", (w, h) => {
    const d = f(Math.min(w, h) * 0.24);
    return `M0 ${d}L${d} 0H${f(w)}V${f(h - d)}L${f(w - d)} ${f(h)}H0Z M0 ${d}H${f(w - d)}V${f(h)} M${f(w - d)} ${d}L${f(w)} 0`;
  }),
  S("browser", "Browser window", "Architecture", (w, h) => {
    const hh = f(Math.min(26, h / 3));
    return `M0 0H${f(w)}V${f(h)}H0Z M0 ${hh}H${f(w)} ${circle(12, hh / 2, 3)} ${circle(24, hh / 2, 3)} ${circle(36, hh / 2, 3)}`;
  }, { ratio: 1.4 }),

  // UML
  S("actor", "Actor", "UML", (w, h) => {
    const hr = f(h * 0.15), cx = f(w / 2);
    return `${circle(cx, hr, hr)} M${cx} ${f(hr * 2)}V${f(h * 0.62)} M0 ${f(h * 0.38)}H${f(w)} M${cx} ${f(h * 0.62)}L0 ${f(h)} M${cx} ${f(h * 0.62)}L${f(w)} ${f(h)}`;
  }, { ratio: 0.6, strokeOnly: true }),
  S("package", "Package", "UML", (w, h) => {
    const t = f(w * 0.45), th = f(Math.min(18, h * 0.16));
    return `M0 0H${t}V${th}H${f(w)}V${f(h)}H0Z`;
  }, { ratio: 1.5 }),
  S("note", "Note", "UML", (w, h) => {
    const d = f(Math.min(w, h) * 0.22);
    return `M0 0H${f(w - d)}L${f(w)} ${d}V${f(h)}H0Z M${f(w - d)} 0V${d}H${f(w)}`;
  }, { ratio: 1.3 }),
];

export const SHAPE_MAP: Record<string, ShapeDef> = Object.fromEntries(SHAPES.map((s) => [s.id, s]));
export const CATEGORIES: Category[] = ["Basic", "Arrows", "Flowchart", "Symbols", "Architecture", "UML"];
export const pathFor = (shape: string, w: number, h: number) =>
  (SHAPE_MAP[shape] ?? SHAPE_MAP.rectangle).path(Math.abs(w), Math.abs(h));
