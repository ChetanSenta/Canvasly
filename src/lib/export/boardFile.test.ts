import { describe, it, expect } from "vitest";
import { serializeBoard, parseBoardFile } from "./boardFile";
import type { BoardElement } from "@/lib/store/elementStore";

function el(partial: Partial<BoardElement> = {}): BoardElement {
  return {
    id: "abc123",
    type: "rectangle",
    x: 1,
    y: 2,
    width: 100,
    height: 50,
    points: null,
    stroke: "#ef4444",
    strokeWidth: 4,
    strokeStyle: "dashed",
    fill: "#fef08a",
    opacity: 0.5,
    sloppiness: 2,
    edges: "straight",
    rotation: 45,
    ...partial,
  };
}

describe("serializeBoard → parseBoardFile roundtrip", () => {
  it("keeps every field of every element type", () => {
    const els = [
      el(),
      el({ id: "t1", type: "text", text: "hello\nworld", fontSize: 32, fontFamily: "Inter" }),
      el({ id: "l1", type: "arrow", points: [0, 0, 10, 20] }),
      el({ id: "p1", type: "pencil", points: [1, 2, 3, 4, 5, 6] }),
    ];
    const parsed = parseBoardFile(serializeBoard(els));
    expect(parsed).toEqual(els);
  });

  it("round-trips native shape labels and their styles", () => {
    const shapes = (["rectangle", "diamond", "ellipse"] as const).map((type) => el({
      id: type, type, text: "Label\nTwo lines", fontSize: 24, fontFamily: "Georgia", labelColor: "#234567",
    }));
    expect(parseBoardFile(serializeBoard(shapes))).toEqual(shapes);
  });

  it("keeps shape-library fields (shape type, labels, bindings)", () => {
    const els = [
      el({
        id: "s1", type: "shape", shapeId: "hexagon", text: "Hi", fontSize: 18,
        labelColor: "#ffffff", labelAlign: "left", labelValign: "top", labelLineHeight: 22,
        sloppiness: 0,
      }),
      el({
        id: "ar1", type: "arrow", points: [0, 0, 100, 50], startId: "s1", endId: "s2",
        startCap: "crow", endCap: "bar", route: "elbow", sa: "t", sb: "l", fixed: true,
        text: "1..n",
      }),
    ];
    const parsed = parseBoardFile(serializeBoard(els));
    expect(parsed).toEqual(els);
  });

  it("sanitizes invalid library enums and defaults shapeId", () => {
    const parsed = parseBoardFile(
      JSON.stringify({
        version: 1,
        type: "live-board",
        elements: [
          { type: "shape", x: 0, y: 0, width: 10, height: 10, startCap: "nuke", labelAlign: "justified" },
          { type: "arrow", points: [0, 0, 1, 1], startId: "a".repeat(100), route: "spiral", sa: "z" },
        ],
      })
    );
    expect(parsed).toHaveLength(2);
    const shape = parsed[0];
    expect(shape.type).toBe("shape");
    expect(shape.shapeId).toBe("rectangle");
    expect(shape.startCap).toBeUndefined();
    expect(shape.labelAlign).toBeUndefined();
    const arrow = parsed[1];
    expect(arrow.startId).toBeUndefined(); // overlong id dropped
    expect(arrow.route).toBeUndefined();
    expect(arrow.sa).toBeUndefined();
  });
});

describe("parseBoardFile validation", () => {
  it("rejects non-JSON", () => {
    expect(() => parseBoardFile("{nope")).toThrow("Invalid JSON file");
  });

  it("rejects JSON that isn't a live-board file", () => {
    expect(() => parseBoardFile('{"type":"other","elements":[]}')).toThrow(
      "Not a live-board export file"
    );
    expect(() => parseBoardFile('"just a string"')).toThrow();
    expect(() => parseBoardFile('{"type":"live-board","elements":{}}')).toThrow();
  });

  it("sanitizes hostile or corrupted fields", () => {
    const parsed = parseBoardFile(
      JSON.stringify({
        version: 1,
        type: "live-board",
        elements: [
          {
            type: "rectangle",
            x: "NaN?",
            y: 10,
            width: -50,
            opacity: 9,
            strokeStyle: "wavy",
            edges: "zigzag",
            sloppiness: 7,
            strokeWidth: 0,
            points: [1, "two"],
            rotation: "spin",
          },
          { type: "wormhole" }, // dropped
          "not an element", // dropped
        ],
      })
    );
    expect(parsed).toHaveLength(1);
    const p = parsed[0];
    expect(p.id).toBeTruthy(); // generated
    expect(p.x).toBe(0); // coerced to default
    expect(p.width).toBe(1); // clamped min
    expect(p.opacity).toBe(1); // clamped to [0,1]
    expect(p.strokeStyle).toBe("solid");
    expect(p.edges).toBe("straight");
    expect(p.sloppiness).toBe(1);
    expect(p.strokeWidth).toBe(0.5);
    expect(p.points).toBeNull(); // invalid points dropped
    expect(p.rotation).toBe(0);
  });

  it("adds text defaults to text elements", () => {
    const parsed = parseBoardFile(
      JSON.stringify({
        version: 1,
        type: "live-board",
        elements: [{ type: "text" }],
      })
    );
    expect(parsed).toHaveLength(1);
    expect(parsed[0].text).toBe("");
    expect(parsed[0].fontSize).toBe(20);
    expect(parsed[0].fontFamily).toBe("Inter");
  });

  it("round-trips image elements with their data URL", () => {
    const img: BoardElement = {
      ...el({ id: "img1", type: "image" }),
      src: "data:image/png;base64,iVBORw0KGgo=",
    };
    const parsed = parseBoardFile(serializeBoard([img]));
    expect(parsed).toEqual([img]);
  });

  it("drops image elements without a valid data-URL src", () => {
    const parsed = parseBoardFile(
      JSON.stringify({
        version: 1,
        type: "live-board",
        elements: [
          { ...el({ type: "image" }), src: "https://evil.example/x.png" },
          { ...el({ type: "image" }) }, // no src at all
        ],
      })
    );
    expect(parsed).toHaveLength(0);
  });

  it("round-trips group ids and sanitizes hostile ones", () => {
    const parsed = parseBoardFile(
      JSON.stringify({
        version: 1,
        type: "live-board",
        elements: [
          { ...el({ id: "g1" }), groupIds: ["grp-a"] },
          { ...el({ id: "g2" }), groupIds: ["grp-a"] },
          { ...el({ id: "g3" }), groupIds: [42, "ok", "", "x".repeat(64)] }, // only "ok" survives
          { ...el({ id: "g4" }), groupIds: "not-an-array" },
        ],
      })
    );
    expect(parsed.find((e) => e.id === "g1")?.groupIds).toEqual(["grp-a"]);
    expect(parsed.find((e) => e.id === "g2")?.groupIds).toEqual(["grp-a"]);
    expect(parsed.find((e) => e.id === "g3")?.groupIds).toEqual(["ok"]);
    expect(parsed.find((e) => e.id === "g4")?.groupIds).toBeUndefined(); // invalid → absent
  });
});
