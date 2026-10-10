import { describe, it, expect } from "vitest";
import { outermostGroupId, expandGroupSelection, remapGroupIds, hasGroupedElements } from "./groups";
import type { BoardElement } from "@/lib/store/elementStore";

function el(partial: Partial<BoardElement> = {}): BoardElement {
  return {
    id: "a",
    type: "rectangle",
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    points: null,
    stroke: "#1f2937",
    strokeWidth: 2,
    strokeStyle: "solid",
    fill: "transparent",
    opacity: 1,
    sloppiness: 1,
    edges: "rounded",
    rotation: 0,
    ...partial,
  };
}

describe("outermostGroupId", () => {
  it("returns the last id, or null when ungrouped", () => {
    expect(outermostGroupId(el())).toBeNull();
    expect(outermostGroupId(el({ groupIds: [] }))).toBeNull();
    expect(outermostGroupId(el({ groupIds: ["g1"] }))).toBe("g1");
    expect(outermostGroupId(el({ groupIds: ["g1", "g2"] }))).toBe("g2"); // nested → outer
  });
});

describe("expandGroupSelection", () => {
  const elements = [
    el({ id: "a", groupIds: ["g1"] }),
    el({ id: "b", groupIds: ["g1"] }),
    el({ id: "c" }), // ungrouped
    el({ id: "d", groupIds: ["g2", "g3"] }), // nested: outer is g3
    el({ id: "e", groupIds: ["g3"] }),
  ];

  it("passes ungrouped elements through", () => {
    expect(expandGroupSelection(elements, ["c"])).toEqual(["c"]);
  });

  it("picking one member picks the whole outermost group", () => {
    const out = expandGroupSelection(elements, ["b"]);
    expect(new Set(out)).toEqual(new Set(["a", "b"]));
  });

  it("expands nested groups at the outer level only", () => {
    const out = expandGroupSelection(elements, ["d"]);
    expect(new Set(out)).toEqual(new Set(["d", "e"])); // g3 members; g1 untouched
  });

  it("merges groups and ungrouped picks", () => {
    const out = expandGroupSelection(elements, ["a", "c"]);
    expect(new Set(out)).toEqual(new Set(["a", "b", "c"]));
  });

  it("ignores unknown ids", () => {
    expect(expandGroupSelection(elements, ["nope"])).toEqual([]);
  });
});

describe("remapGroupIds", () => {
  it("gives copies fresh group ids, mapped consistently within the set", () => {
    let n = 0;
    const fresh = () => `new-${++n}`;
    const copies = remapGroupIds(
      [el({ id: "a", groupIds: ["g1", "g2"] }), el({ id: "b", groupIds: ["g1"] })],
      fresh
    );
    expect(copies[0].groupIds).toEqual(["new-1", "new-2"]);
    expect(copies[1].groupIds).toEqual(["new-1"]); // same g1 → same fresh id
  });

  it("leaves ungrouped elements untouched", () => {
    const copies = remapGroupIds([el({ id: "a" })], () => "x");
    expect(copies[0].groupIds).toEqual([]);
  });
});

describe("hasGroupedElements", () => {
  it("detects any grouped element", () => {
    expect(hasGroupedElements([el(), el()])).toBe(false);
    expect(hasGroupedElements([el(), el({ groupIds: ["g"] })])).toBe(true);
  });
});
