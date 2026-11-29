import { describe, expect, it } from "vitest";
import { getCursor } from "./canvasCursor";
import type { HandleId } from "./selection";
import type { ToolType } from "./store/uiStore";

describe("canvas cursor", () => {
  const tools: Record<ToolType, RegExp> = {
    select: /^default$/, hand: /^grab$/, rectangle: /^crosshair$/, diamond: /^crosshair$/,
    ellipse: /^crosshair$/, arrow: /^crosshair$/, line: /^crosshair$/, pencil: /svg.*5 27, crosshair$/,
    eraser: /svg.*16 16, crosshair$/, text: /^text$/, image: /^crosshair$/, library: /^copy$/,
  };

  it.each(Object.entries(tools))("uses the %s tool cursor", (tool, expected) => {
    expect(getCursor({ tool: tool as ToolType })).toMatch(expected);
  });

  const handles: [HandleId, string, string][] = [
    ["e", "ew", "nwse"], ["se", "nwse", "ns"], ["s", "ns", "nesw"], ["sw", "nesw", "ew"],
    ["w", "ew", "nwse"], ["nw", "nwse", "ns"], ["n", "ns", "nesw"], ["ne", "nesw", "ew"],
  ];
  it.each(handles)("resolves handle %s before and after rotation", (handle, flat, rotated) => {
    expect(getCursor({ tool: "select", target: { handle, rotation: 0 } })).toBe(`${flat}-resize`);
    expect(getCursor({ tool: "select", drag: { handle, rotation: 44 } })).toBe(`${rotated}-resize`);
  });

  it("resolves hover, drag and permission overrides", () => {
    expect(getCursor({ tool: "select", target: "object" })).toBe("move");
    expect(getCursor({ tool: "select", target: "locked" })).toBe("default");
    expect(getCursor({ tool: "select", target: "rotate" })).toMatch(/svg/);
    expect(getCursor({ tool: "select", drag: "rotate" })).toMatch(/svg/);
    expect(getCursor({ tool: "select", target: "endpoint" })).toBe("crosshair");
    expect(getCursor({ tool: "select", drag: "endpoint" })).toBe("move");
    expect(getCursor({ tool: "select", target: "text" })).toBe("text");
    expect(getCursor({ tool: "select", drag: "marquee" })).toBe("crosshair");
    expect(getCursor({ tool: "select", target: "object", canEdit: false })).toBe("default");
    expect(getCursor({ tool: "pencil", canEdit: false })).toBe("not-allowed");
    expect(getCursor({ tool: "hand", canEdit: false })).toBe("grab");
    expect(getCursor({ tool: "pencil", space: true })).toBe("grab");
    expect(getCursor({ tool: "pencil", panning: true })).toBe("grabbing");
  });
});
