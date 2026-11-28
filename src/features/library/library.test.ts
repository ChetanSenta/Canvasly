import { describe, it, expect, beforeEach } from "vitest";
import { layoutShapeLabel, SHAPE_LABEL_PADDING, shapeLabelBounds } from "./render";
import { SHAPES, CATEGORIES, pathFor } from "./shapes";
import {
  DIAGRAMS,
  SAMPLE_SQL,
  sqlToSchema,
  erDiagram,
} from "./diagrams";
import { connect, autoSides, sidePoint, rerouteBound, elementsBounds } from "./geometry";
import { defaultSize, shapeElement, ShapeDrawController } from "./insert";
import { fromLib, toLib, rerouteBoundBoard, libraryAdapter } from "./adapter";
import type { LibElement, Style } from "./types";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";
import { undoManager, undo } from "@/lib/collab/undo";

// ---------------------------------------------------------------------------
// Section 2 — shape registry
// ---------------------------------------------------------------------------

describe("shape registry", () => {
  it("has unique ids and every category populated", () => {
    const ids = SHAPES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of CATEGORIES) {
      expect(SHAPES.filter((s) => s.category === c).length).toBeGreaterThan(0);
    }
  });

  it("pathFor emits non-empty paths with absolute coords for any size", () => {
    for (const s of SHAPES) {
      const d = pathFor(s.id, 120, 80);
      expect(d.length).toBeGreaterThan(4);
      expect(d.startsWith("M")).toBe(true);
    }
  });

  it("falls back to rectangle for unknown ids", () => {
    expect(pathFor("nope", 10, 10)).toBe(pathFor("rectangle", 10, 10));
  });

  it("defaultSize respects the aspect ratio", () => {
    expect(defaultSize("rectangle")).toEqual({ w: 160, h: 160 / 1.5 });
    expect(defaultSize("arrowUp").h).toBe(160); // ratio < 1 → height-driven
  });
});

// ---------------------------------------------------------------------------
// Section 5 — diagrams + SQL parser
// ---------------------------------------------------------------------------

describe("sqlToSchema", () => {
  it("parses PK, inline FK, and table-level FK", () => {
    const tables = sqlToSchema(SAMPLE_SQL);
    expect(tables.map((t) => t.name)).toEqual(["users", "orders", "order_items"]);
    const orders = tables[1];
    expect(orders.columns.find((c) => c.name === "id")?.pk).toBe(true);
    expect(orders.columns.find((c) => c.name === "user_id")?.fk).toEqual({
      table: "users",
      column: "id",
    });
    expect(tables[2].columns.find((c) => c.name === "order_id")?.fk).toEqual({
      table: "orders",
      column: "id",
    });
  });

  it("handles quoted identifiers, schema-qualified names, and comments", () => {
    const tables = sqlToSchema(`
      -- a comment
      CREATE TABLE IF NOT EXISTS "app"."users" (
        \`id\` INT PRIMARY KEY, /* block */
        \`weird col\` VARCHAR(10)
      );
    `);
    expect(tables).toHaveLength(1);
    expect(tables[0].name).toBe("users");
    expect(tables[0].columns[0].pk).toBe(true);
    expect(tables[0].columns[1].name).toBe("weird col");
  });

  it("supports table-level PRIMARY KEY / FOREIGN KEY clauses", () => {
    const tables = sqlToSchema(`
      CREATE TABLE join_table (
        a INT,
        b INT,
        PRIMARY KEY (a, b),
        FOREIGN KEY (a) REFERENCES one(id),
        FOREIGN KEY (b) REFERENCES two(id)
      );
    `);
    const t = tables[0];
    expect(t.columns.every((c) => c.pk)).toBe(true);
    expect(t.columns[0].fk).toEqual({ table: "one", column: "id" });
    expect(t.columns[1].fk).toEqual({ table: "two", column: "id" });
  });

  it("returns [] for SQL without CREATE TABLE", () => {
    expect(sqlToSchema("SELECT 1;")).toEqual([]);
  });
});

describe("diagrams", () => {
  it("all 7 diagrams build with elements", () => {
    expect(DIAGRAMS).toHaveLength(7);
    for (const d of DIAGRAMS) {
      const els = d.build();
      expect(els.length, d.id).toBeGreaterThan(0);
      // Every built element has geometry.
      for (const e of els) {
        expect(Number.isFinite(e.x) && Number.isFinite(e.y)).toBe(true);
      }
    }
  });

  it("every diagram arrow references existing shapes", () => {
    for (const d of DIAGRAMS) {
      const els = d.build();
      const ids = new Set(els.map((e) => e.id));
      for (const e of els) {
        if (e.startId) expect(ids.has(e.startId), `${d.id}: ${e.startId}`).toBe(true);
        if (e.endId) expect(ids.has(e.endId), `${d.id}: ${e.endId}`).toBe(true);
      }
    }
  });

  it("ER diagram uses crow's-foot + bar caps for relations", () => {
    const rels = erDiagram(sqlToSchema(SAMPLE_SQL)).filter((e) => e.type === "arrow");
    expect(rels.length).toBeGreaterThan(0);
    for (const r of rels) {
      expect(r.startCap).toBe("crow");
      expect(r.endCap).toBe("bar");
    }
  });

  it("ER diagram from custom SQL reflects the parsed tables", () => {
    const els = DIAGRAMS.find((d) => d.id === "er")!.build({
      sql: "CREATE TABLE a (id INT PRIMARY KEY); CREATE TABLE b (id INT PRIMARY KEY, a_id INT REFERENCES a(id));",
    });
    const texts = els.filter((e) => e.type === "shape").map((e) => e.text);
    expect(texts).toContain("a");
    expect(texts).toContain("b");
  });
});

// ---------------------------------------------------------------------------
// Section 3 — geometry / connectors / binding
// ---------------------------------------------------------------------------

const box = (id: string, x: number, y: number): LibElement => ({
  id,
  type: "shape",
  shape: "rectangle",
  x,
  y,
  w: 100,
  h: 60,
});

describe("connector geometry", () => {
  it("autoSides picks horizontal vs vertical faces by dominant axis", () => {
    expect(autoSides(box("a", 0, 0), box("b", 300, 10))).toEqual(["r", "l"]);
    expect(autoSides(box("a", 0, 0), box("b", -300, 10))).toEqual(["l", "r"]);
    expect(autoSides(box("a", 0, 0), box("b", 10, 300))).toEqual(["b", "t"]);
    expect(autoSides(box("a", 0, 0), box("b", 10, -300))).toEqual(["t", "b"]);
  });

  it("sidePoint lands on the face midpoint", () => {
    const b = box("a", 10, 20);
    expect(sidePoint(b, "t")).toEqual({ x: 60, y: 20 });
    expect(sidePoint(b, "b")).toEqual({ x: 60, y: 80 });
    expect(sidePoint(b, "l")).toEqual({ x: 10, y: 50 });
    expect(sidePoint(b, "r")).toEqual({ x: 110, y: 50 });
  });

  it("connect binds endpoints and honors explicit sides", () => {
    const a = box("a", 0, 0);
    const b = box("b", 300, 0);
    const arrow = connect(a, b, { sa: "b", sb: "t", route: "elbow", text: "yes" });
    expect(arrow.startId).toBe("a");
    expect(arrow.endId).toBe("b");
    expect(arrow.fixed).toBe(true);
    expect(arrow.points).toHaveLength(4); // elbow → 2 bends
    expect(arrow.text).toBe("yes");
    expect(arrow.points![0]).toEqual(sidePoint(a, "b"));
    expect(arrow.points![3]).toEqual(sidePoint(b, "t"));
  });

  it("rerouteBound follows a moved shape and keeps fixed sides", () => {
    const a = box("a", 0, 0);
    const b = box("b", 300, 0);
    const arrow = connect(a, b, { sa: "t", sb: "t", route: "elbow" });
    const moved = { ...a, y: 200 };
    const routed = rerouteBound([moved, b, arrow], new Set(["a"]));
    const out = routed[2];
    expect(out.points![0]).toEqual(sidePoint(moved, "t")); // follows the shape
    expect(out.sa).toBe("t"); // fixed side preserved
    expect(out.points![0].y).toBe(200);
  });

  it("rerouteBound leaves unbound arrows and untouched shapes alone", () => {
    const a = box("a", 0, 0);
    const arrow: LibElement = {
      id: "ar1", type: "arrow", x: 0, y: 0, w: 10, h: 10,
      points: [{ x: 0, y: 0 }, { x: 10, y: 10 }],
    };
    const routed = rerouteBound([a, arrow], new Set(["a"]));
    expect(routed[1]).toBe(arrow); // identity — nothing recomputed
  });

  it("elementsBounds spans points and boxes", () => {
    const b = elementsBounds([box("a", 10, 20), { ...box("b", 0, 0), points: [{ x: -5, y: 0 }, { x: 50, y: 80 }] }]);
    expect(b).toEqual({ x: -5, y: 0, w: 115, h: 80 });
  });
});

// ---------------------------------------------------------------------------
// Section 6 — insert/draw logic
// ---------------------------------------------------------------------------

describe("ShapeDrawController", () => {
  const adapter = {
    ...libraryAdapter,
    addElements: (els: LibElement[]) => els.map((e) => e.id),
    selectElements: () => {},
  };

  it("drag produces a shape at the drag rect", () => {
    const c = new ShapeDrawController(adapter, "rectangle");
    c.begin({ x: 0, y: 0 });
    const draft = c.update({ x: 100, y: 50 })!;
    expect(draft.w).toBe(100);
    expect(draft.h).toBe(50);
    const el = c.end()!;
    expect(el.x).toBe(0);
    expect(el.w).toBe(100);
  });

  it("Shift snaps to a square, Alt draws from the center", () => {
    const c = new ShapeDrawController(adapter, "rectangle");
    c.begin({ x: 0, y: 0 });
    const sq = c.update({ x: 100, y: 20 }, { shift: true })!;
    expect(sq.w).toBe(100);
    expect(sq.h).toBe(100);

    c.cancel();
    c.begin({ x: 0, y: 0 });
    const centered = c.update({ x: 50, y: 50 }, { alt: true })!;
    expect(centered.x).toBe(-50);
    expect(centered.y).toBe(-50);
    expect(centered.w).toBe(100);
    expect(centered.h).toBe(100);
  });

  it("plain click yields the default size centered on the click", () => {
    const c = new ShapeDrawController(adapter, "rectangle");
    c.begin({ x: 400, y: 300 });
    c.update({ x: 402, y: 301 }); // tiny drag → still a click
    const el = c.end()!;
    const { w, h } = defaultSize("rectangle");
    expect(el.w).toBe(w);
    expect(el.h).toBe(h);
    expect(el.x).toBe(400 - w / 2);
    expect(el.y).toBe(300 - h / 2);
  });

  it("shapeElement carries the current style", () => {
    const el = shapeElement("hexagon", {
      stroke: "#ff0000", fill: "#00ff00", strokeWidth: 3, dash: "dashed", opacity: 0.5, sloppiness: 2,
    }, 0, 0, 10, 10);
    expect(el.stroke).toBe("#ff0000");
    expect(el.fill).toBe("#00ff00");
    expect(el.dash).toBe("dashed");
    expect(el.sloppiness).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Step 2 — mappers + adapter (store integration)
// ---------------------------------------------------------------------------

const store = () => useElementStore.getState();
const ui = () => useUIStore.getState();

beforeEach(() => {
  store().clear();
  undoManager.clear();
  ui().setSelectedIds([]);
});

describe("fromLib / toLib", () => {
  const style: Style = { stroke: "#111", fill: "none", strokeWidth: 2, dash: "solid", opacity: 1, sloppiness: 0 };

  it("round-trips a shape with bindings and label styling", () => {
    const lib: LibElement = {
      id: "s1", type: "shape", shape: "hexagon", x: 5, y: 6, w: 100, h: 60,
      text: "Hi", fontSize: 18, textColor: "#fff", align: "left", valign: "top",
      lineHeight: 20, sloppiness: 0, groupId: "g1",
    };
    const board = fromLib(lib, style);
    expect(board.type).toBe("shape");
    expect(board.shapeId).toBe("hexagon");
    expect(board.groupIds).toEqual(["g1"]);
    const back = toLib({ ...board, id: "s1" } as BoardElement);
    expect(back.type).toBe("shape");
    expect(back.shape).toBe("hexagon");
    expect(back.text).toBe("Hi");
    expect(back.textColor).toBe("#fff");
    expect(back.groupId).toBe("g1");
  });

  it("remaps bound arrow endpoints through idMap and flattens points", () => {
    const lib: LibElement = {
      id: "ar1", type: "arrow", x: 0, y: 0, w: 100, h: 0,
      points: [{ x: 0, y: 0 }, { x: 100, y: 0 }],
      startId: "s1", endId: "s2", startCap: "crow", endCap: "bar", route: "elbow", sa: "t", sb: "b", fixed: true,
    };
    const idMap = new Map([["s1", "N1"], ["s2", "N2"]]);
    const board = fromLib(lib, style, idMap) as BoardElement;
    expect(board.startId).toBe("N1");
    expect(board.endId).toBe("N2");
    expect(board.points).toEqual([0, 0, 100, 0]);
    expect(board.startCap).toBe("crow");
    expect(board.route).toBe("elbow");
    const back = toLib(board);
    expect(back.points).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }]);
    expect(back.fixed).toBe(true);
  });
});

describe("libraryAdapter.addElements", () => {
  it("inserts a whole diagram in ONE undo step with resolvable bindings", () => {
    const els = DIAGRAMS.find((d) => d.id === "flowchart")!.build();
    const ids = libraryAdapter.addElements(els);
    expect(ids).toHaveLength(els.length);
    expect(store().elements).toHaveLength(els.length);
    // Ids preserved & bindings remapped to the stored shapes.
    const stored = new Set(store().elements.map((e) => e.id));
    for (const el of store().elements) {
      if (el.startId) expect(stored.has(el.startId)).toBe(true);
      if (el.endId) expect(stored.has(el.endId)).toBe(true);
    }
    // One undo removes everything.
    undo();
    expect(store().elements).toHaveLength(0);
  });

  it("reads style from Tool Settings", () => {
    ui().updateToolSettings({ stroke: "#abcdef", fill: "#123456", strokeWidth: 7, strokeStyle: "dotted" });
    libraryAdapter.addElements([shapeElement("rectangle", libraryAdapter.getStyle(), 0, 0, 10, 10)]);
    const el = store().elements[0];
    expect(el.stroke).toBe("#abcdef");
    expect(el.fill).toBe("#123456");
    expect(el.strokeStyle).toBe("dotted");
    ui().updateToolSettings({ stroke: "#1f2937", fill: "transparent", strokeWidth: 4, strokeStyle: "solid" });
  });
});

describe("rerouteBoundBoard", () => {
  const base = (id: string, over: Partial<BoardElement> = {}): BoardElement => ({
    id, type: "shape", shapeId: "rectangle",
    x: 0, y: 0, width: 100, height: 60, points: null,
    stroke: "#000", strokeWidth: 2, strokeStyle: "solid", fill: "none",
    opacity: 1, sloppiness: 0, edges: "straight", rotation: 0,
    ...over,
  });

  it("produces arrow patches for bound arrows (pending-aware)", () => {
    const a = base("a");
    const b = base("b", { x: 300 });
    const arrow = base("ar", {
      type: "arrow",
      shapeId: undefined,
      points: [50, 60, 300, 30],
      width: 250,
      height: 30,
      startId: "a",
      endId: "b",
    });
    // Move `a` down 100 — patch NOT yet applied to the store copy.
    const patches = [{ id: "a", patch: { y: 100 } }];
    const out = rerouteBoundBoard([a, b, arrow], new Set(["a"]), patches);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("ar");
    const pts = out[0].patch.points as number[];
    // Start follows a's right-edge midpoint after the pending move (y 0→100).
    expect(pts[0]).toBe(100);
    expect(pts[1]).toBe(130);
  });

  it("returns nothing when no bound shapes moved", () => {
    const a = base("a");
    expect(rerouteBoundBoard([a], new Set())).toEqual([]);
  });
});

describe("shape label safe area", () => {
  const box: BoardElement = {
    id: "label-box", type: "rectangle", x: 20, y: 40, width: 480, height: 360,
    stroke: "#9333ea", fill: "#e9d5ff", strokeWidth: 4, strokeStyle: "solid",
    edges: "straight", opacity: 1, sloppiness: 0, rotation: 30, points: null,
  };

  it.each([
    ["rectangle", "straight", 1, SHAPE_LABEL_PADDING],
    ["rectangle", "rounded", 1, 60 * (1 - Math.SQRT1_2)],
    ["ellipse", "straight", Math.SQRT1_2, SHAPE_LABEL_PADDING],
    ["diamond", "straight", 0.5, SHAPE_LABEL_PADDING],
  ] as const)("centers the %s (%s) safe box and preserves its inset", (type, edges, fraction, padding) => {
    const bounds = shapeLabelBounds({ ...box, type, edges });
    expect(bounds.x + bounds.width / 2).toBeCloseTo(box.x + box.width / 2, 8);
    expect(bounds.y + bounds.height / 2).toBeCloseTo(box.y + box.height / 2, 8);
    expect((box.width * fraction - bounds.width) / 2).toBeCloseTo(padding + 2, 8);
    expect((box.height * fraction - bounds.height) / 2).toBeCloseTo(padding + 2, 8);
  });

  const metricsContext = {
    save() {},
    restore() {},
    measureText(text: string) {
      const width = text.length * 8;
      return { width, actualBoundingBoxLeft: width / 2 - 1, actualBoundingBoxRight: width / 2 + 1,
        actualBoundingBoxAscent: 10, actualBoundingBoxDescent: text.includes("y") ? 3 : 0 };
    },
  } as unknown as CanvasRenderingContext2D;

  it("centers the ink of every line and balances the top and bottom gaps", () => {
    const layout = layoutShapeLabel(metricsContext, { ...box, text: "  ABC\nyes", fontSize: 16 });
    const [first, last] = layout.lines;
    expect(first.text).toBe("ABC");
    for (const line of layout.lines) {
      const ink = metricsContext.measureText(line.text);
      const leftGap = line.x - ink.actualBoundingBoxLeft - layout.bounds.x;
      const rightGap = layout.bounds.x + layout.bounds.width - line.x - ink.actualBoundingBoxRight;
      expect(leftGap).toBeCloseTo(rightGap, 8);
    }
    const topGap = first.y - 10 - layout.bounds.y;
    const bottomGap = layout.bounds.y + layout.bounds.height - last.y - 3;
    expect(topGap).toBeCloseTo(bottomGap, 8);
  });

  it("wraps unbroken text and fits an ellipsis when a manually reduced shape cannot fit the label", () => {
    const layout = layoutShapeLabel(metricsContext, { ...box, width: 120, height: 90, text: "x".repeat(500), fontSize: 16 });
    expect(layout.fontSize).toBe(12);
    expect(layout.lines.length).toBeGreaterThan(1);
    expect(layout.lines.at(-1)?.text).toMatch(/…$/);
    for (const line of layout.lines) {
      expect(metricsContext.measureText(line.text).width).toBeLessThanOrEqual(layout.bounds.width);
    }
    expect(layout.height).toBeLessThanOrEqual(layout.bounds.height);
  });

});
