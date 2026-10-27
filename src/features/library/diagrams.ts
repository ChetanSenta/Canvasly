/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 5: diagrams
   ===================================================================== */
import type { LibElement } from "./types";
import { uid } from "./types";
import { connect, makeArrow } from "./geometry";

export const PALETTE = {
  blue: { stroke: "#2563eb", fill: "#dbeafe" }, green: { stroke: "#16a34a", fill: "#dcfce7" },
  amber: { stroke: "#d97706", fill: "#fef3c7" }, red: { stroke: "#dc2626", fill: "#fee2e2" },
  violet: { stroke: "#7c3aed", fill: "#ede9fe" }, teal: { stroke: "#0d9488", fill: "#ccfbf1" },
  pink: { stroke: "#db2777", fill: "#fce7f3" }, slate: { stroke: "#334155", fill: "#f1f5f9" },
} as const;
type Tone = keyof typeof PALETTE;

function box(shape: string, x: number, y: number, w: number, h: number, text?: string, t: Tone = "slate", o: Partial<LibElement> = {}): LibElement {
  return {
    id: uid(), type: "shape", shape, x, y, w, h, text,
    fontSize: 15, stroke: PALETTE[t].stroke, fill: PALETTE[t].fill,
    strokeWidth: 2, dash: "solid", opacity: 1, sloppiness: 0, ...o,
  };
}

function flowchart(): LibElement[] {
  const s = box("terminator", -80, 0, 160, 56, "Start", "green");
  const io = box("parallelogram", -100, 100, 200, 64, "Enter credentials", "blue");
  const v = box("rectangle", -90, 210, 180, 60, "Validate", "slate");
  const d = box("diamond", -100, 320, 200, 110, "Valid?", "amber");
  const ok = box("roundedRect", -90, 490, 180, 60, "Create session", "green");
  const end = box("terminator", -80, 600, 160, 56, "Dashboard", "green");
  const err = box("roundedRect", 230, 347, 170, 56, "Show error", "red");
  return [s, io, v, d, ok, end, err,
    connect(s, io), connect(io, v), connect(v, d),
    connect(d, ok, { text: "Yes" }), connect(ok, end),
    connect(d, err, { text: "No" }),
    connect(err, io, { route: "elbow", sa: "t", sb: "r", dash: "dashed" })];
}

export interface ERTable {
  name: string;
  columns: { name: string; type: string; pk?: boolean; fk?: { table: string; column: string } }[];
}
export const SAMPLE_SQL = `CREATE TABLE users (
  id INT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL
);

CREATE TABLE orders (
  id INT PRIMARY KEY,
  user_id INT NOT NULL,
  total DECIMAL(10,2),
  status VARCHAR(30),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE order_items (
  id INT PRIMARY KEY,
  order_id INT REFERENCES orders(id),
  product VARCHAR(200),
  qty INT
);`;

const ids = (s: string) => s.split(",").map((x) => x.replace(/[`"'\s]/g, ""));

function splitTop(s: string): string[] {
  const out: string[] = []; let cur = "", depth = 0, q = "";
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = ""; continue; }
    if (ch === "'" || ch === '"' || ch === "`") { q = ch; cur += ch; continue; }
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

/** Small CREATE TABLE parser: PK, inline/table-level FK, schema-qualified names, quoted identifiers. */
export function sqlToSchema(sql: string): ERTable[] {
  const clean = sql.replace(/--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const re =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:[`"']?\w+[`"']?\.)?[`"']?(\w+)[`"']?\s*\(/gi;
  const tables: ERTable[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    let depth = 1, i = re.lastIndex;
    while (i < clean.length && depth > 0) { if (clean[i] === "(") depth++; else if (clean[i] === ")") depth--; i++; }
    const body = clean.slice(re.lastIndex, i - 1);
    re.lastIndex = i;
    const t: ERTable = { name: m[1], columns: [] };
    for (const part of splitTop(body)) {
      const s = part.trim();
      if (!s) continue;
      let k: RegExpMatchArray | null;
      if ((k = s.match(/^(?:constraint\s+\S+\s+)?primary\s+key\s*\(([^)]+)\)/i))) {
        const pkNames = ids(k[1]);
        pkNames.forEach((n) => { const col = t.columns.find((c) => c.name === n); if (col) col.pk = true; });
        continue;
      }
      if ((k = s.match(/^(?:constraint\s+\S+\s+)?foreign\s+key\s*\(([^)]+)\)\s*references\s+(?:[`"']?\w+[`"']?\.)?[`"']?(\w+)[`"']?\s*(?:\(([^)]+)\))?/i))) {
        const fk = k;
        const col = t.columns.find((c) => c.name === ids(fk[1])[0]);
        if (col) col.fk = { table: fk[2], column: fk[3] ? ids(fk[3])[0] : "id" };
        continue;
      }
      if (/^(constraint|unique|key|index|check)\b/i.test(s)) continue;
      const cm = s.match(/^(?:[`"']([^`"']+)[`"']|(\w+))\s+(\w+(?:\s*\([^)]*\))?)([\s\S]*)$/);
      if (!cm) continue;
      const col: ERTable["columns"][number] = {
        name: cm[1] ?? cm[2],
        type: cm[3].replace(/\s+/g, "").toUpperCase(),
        pk: /primary\s+key/i.test(cm[4]),
      };
      const r = cm[4].match(/references\s+(?:[`"']?\w+[`"']?\.)?[`"']?(\w+)[`"']?\s*(?:\(([^)]+)\))?/i);
      if (r) col.fk = { table: r[1], column: r[2] ? ids(r[2])[0] : "id" };
      t.columns.push(col);
    }
    tables.push(t);
  }
  return tables;
}

export function erDiagram(tables: ERTable[]): LibElement[] {
  const W = 250, HH = 38, RH = 24, GX = 130, GY = 90;
  const COLS = tables.length <= 2 ? Math.max(1, tables.length) : tables.length <= 6 ? 2 : 3;
  const tones: Tone[] = ["violet", "blue", "teal", "amber", "pink", "green"];
  const heights = tables.map((t) => Math.max(1, t.columns.length) * RH + 16);
  const rowH: number[] = [];
  heights.forEach((h, i) => { const r = Math.floor(i / COLS); rowH[r] = Math.max(rowH[r] ?? 0, h + HH); });
  const out: LibElement[] = [], bodies = new Map<string, LibElement>();
  tables.forEach((t, i) => {
    const col = i % COLS, r = Math.floor(i / COLS), tone = tones[i % tones.length], g = uid("grp");
    const x = col * (W + GX); let y = 0;
    for (let k = 0; k < r; k++) y += rowH[k] + GY;
    out.push(box("rectangle", x, y, W, HH, t.name, tone, {
      fill: PALETTE[tone].stroke, textColor: "#ffffff", fontSize: 16, groupId: g,
    }));
    const bodyText = t.columns.map((c) =>
      `${c.pk ? "PK" : c.fk ? "FK" : "  "}   ${c.name} · ${c.type.toLowerCase()}`
    ).join("\n") || " ";
    const body = box("rectangle", x, y + HH, W, heights[i], bodyText, tone, {
      fill: "#ffffff", align: "left", valign: "top", fontSize: 13, lineHeight: RH, groupId: g,
    });
    out.push(body);
    bodies.set(t.name.toLowerCase(), body);
  });
  tables.forEach((t) => t.columns.forEach((c) => {
    const src = bodies.get(t.name.toLowerCase()), dst = c.fk && bodies.get(c.fk.table.toLowerCase());
    if (src && dst && src !== dst) {
      out.push(connect(src, dst, { route: "elbow", startCap: "crow", endCap: "bar", stroke: "#64748b" }));
    }
  }));
  return out;
}

function architecture(): LibElement[] {
  const vpc = box("frame", 205, -140, 960, 470, "Private VPC", "slate", { dash: "dashed", fill: "transparent", valign: "top", lineHeight: 20 });
  const client = box("browser", 0, 100, 140, 80, "Web / Mobile", "blue");
  const cdn = box("cloud", 0, -70, 140, 90, "CDN", "teal");
  const lb = box("hexagon", 235, 100, 140, 80, "Load balancer", "violet");
  const api1 = box("server", 470, 10, 150, 80, "API server 1", "blue");
  const api2 = box("server", 470, 190, 150, 80, "API server 2", "blue");
  const cache = box("cylinder", 750, -100, 120, 100, "Redis", "red");
  const db = box("cylinder", 750, 50, 120, 110, "PostgreSQL", "green");
  const q = box("queue", 730, 215, 170, 60, "Kafka", "amber");
  const worker = box("server", 990, 210, 150, 70, "Worker", "slate");
  const store = box("cube", 990, -10, 120, 100, "Object storage", "amber");
  const E = { route: "elbow" as const };
  return [vpc, client, cdn, lb, api1, api2, cache, db, q, worker, store,
    connect(client, cdn, E), connect(client, lb, E), connect(lb, api1, E), connect(lb, api2, E),
    connect(api1, cache, E), connect(api1, db, E), connect(api2, db, E), connect(api2, q, E),
    connect(q, worker, E), connect(worker, store, E)];
}

function mindMap(): LibElement[] {
  const branches = [
    { t: "Frontend", kids: ["React", "Tailwind", "State"] }, { t: "Backend", kids: ["API", "Auth", "Jobs"] },
    { t: "Data", kids: ["Postgres", "Redis"] }, { t: "DevOps", kids: ["CI/CD", "Docker", "Monitoring"] },
    { t: "Design", kids: ["Figma", "Tokens"] }, { t: "Testing", kids: ["Unit", "E2E"] },
  ];
  const tones: Tone[] = ["blue", "green", "amber", "pink", "teal", "red"];
  const c = box("ellipse", -95, -45, 190, 90, "My Project", "violet", { fontSize: 18 });
  const out: LibElement[] = [c];
  branches.forEach((b, i) => {
    const a = (i / branches.length) * Math.PI * 2 - Math.PI / 2, tone = tones[i % tones.length];
    const be = box("roundedRect", Math.cos(a) * 280 - 65, Math.sin(a) * 215 - 24, 130, 48, b.t, tone);
    out.push(be, connect(c, be, { stroke: PALETTE[tone].stroke, endCap: "none" }));
    b.kids.forEach((k, j) => {
      const a2 = a + (j - (b.kids.length - 1) / 2) * 0.34;
      const ke = box("roundedRect", Math.cos(a2) * 520 - 50, Math.sin(a2) * 420 - 18, 100, 36, k, tone, { fontSize: 13, fill: "#ffffff" });
      out.push(ke, connect(be, ke, { stroke: PALETTE[tone].stroke, endCap: "none" }));
    });
  });
  return out;
}

interface TreeNode { t: string; kids?: TreeNode[] }

function orgChart(root: TreeNode): LibElement[] {
  const W = 160, H = 56, GX = 28, GY = 90, out: LibElement[] = [];
  const tones: Tone[] = ["violet", "blue", "teal", "green"];
  const width = (n: TreeNode): number =>
    n.kids?.length ? Math.max(W, n.kids.reduce((s, k) => s + width(k), 0) + GX * (n.kids.length - 1)) : W;
  const place = (n: TreeNode, left: number, depth: number): LibElement => {
    const el = box("roundedRect", left + width(n) / 2 - W / 2, depth * (H + GY), W, H, n.t, tones[Math.min(depth, 3)]);
    out.push(el);
    let cx = left;
    const kids = n.kids?.map((k) => { const ch = place(k, cx, depth + 1); cx += width(k) + GX; return ch; }) ?? [];
    kids.forEach((ch) => out.push(connect(el, ch, { route: "elbow", sa: "b", sb: "t" })));
    return el;
  };
  place(root, 0, 0);
  return out;
}

function sequence(): LibElement[] {
  const names = ["Client", "API", "Auth", "Database"], tones: Tone[] = ["blue", "violet", "amber", "green"];
  const GAP = 230, LEN = 430, out: LibElement[] = [], xs = names.map((_, i) => i * GAP);
  names.forEach((n, i) => {
    out.push(box("roundedRect", xs[i] - 70, 0, 140, 44, n, tones[i]));
    out.push(makeArrow([{ x: xs[i], y: 44 }, { x: xs[i], y: LEN }], { dash: "dashed", endCap: "none", stroke: "#94a3b8", strokeWidth: 1.5 }));
  });
  const msgs: [number, number, string, boolean][] = [
    [0, 1, "POST /login", false], [1, 2, "verify(credentials)", false], [2, 3, "SELECT user", false],
    [3, 2, "user row", true], [2, 1, "JWT token", true], [1, 0, "200 OK + cookie", true],
  ];
  msgs.forEach(([a, b, t, ret], i) => {
    const y = 100 + i * 55;
    out.push(makeArrow([{ x: xs[a], y }, { x: xs[b], y }], { text: t, dash: ret ? "dashed" : "solid", stroke: "#334155" }));
  });
  return out;
}

function kanban(): LibElement[] {
  const cols: [string, Tone, string[]][] = [
    ["To do", "slate", ["Design schema", "Write API spec", "Plan sprint"]],
    ["In progress", "amber", ["Build canvas", "Live cursors"]],
    ["Done", "green", ["Set up repo", "Auth flow"]],
  ];
  const out: LibElement[] = [];
  cols.forEach(([title, tone, cards], i) => {
    const x = i * 290;
    out.push(box("frame", x, 0, 260, 400, title, tone, { fill: "#f8fafc", valign: "top", lineHeight: 20, fontSize: 15 }));
    cards.forEach((c, j) => out.push(box("roundedRect", x + 20, 52 + j * 84, 220, 64, c, tone)));
  });
  return out;
}

export interface DiagramDef {
  id: string; name: string; description: string; icon: string;
  build: (o?: { sql?: string }) => LibElement[];
}

export const DIAGRAMS: DiagramDef[] = [
  { id: "flowchart", name: "Flowchart", description: "Login flow with a decision and an error loop", icon: "diamond", build: flowchart },
  { id: "er", name: "ER diagram", description: "Tables + crow's-foot relations — paste your own SQL", icon: "cylinder", build: (o) => erDiagram(sqlToSchema(o?.sql ?? SAMPLE_SQL)) },
  { id: "architecture", name: "System architecture", description: "Client → LB → APIs → cache, DB, queue, worker", icon: "server", build: architecture },
  { id: "mindmap", name: "Mind map", description: "Central idea with 6 branches and sub-topics", icon: "ellipse", build: mindMap },
  { id: "org", name: "Org chart", description: "Auto-laid-out hierarchy tree", icon: "roundedRect",
    build: () => orgChart({ t: "CEO", kids: [{ t: "CTO", kids: [{ t: "Frontend" }, { t: "Backend" }, { t: "DevOps" }] }, { t: "CPO", kids: [{ t: "Design" }, { t: "Research" }] }, { t: "CFO", kids: [{ t: "Finance" }] }] }) },
  { id: "sequence", name: "Sequence diagram", description: "Lifelines with request / response messages", icon: "actor", build: sequence },
  { id: "kanban", name: "Kanban board", description: "To do / In progress / Done with cards", icon: "frame", build: kanban },
];
