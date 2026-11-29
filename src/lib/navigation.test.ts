import { describe, expect, it } from "vitest";
import { safeNextPath } from "./navigation";

describe("safeNextPath", () => {
  it("preserves local board paths, queries and fragments", () => {
    expect(safeNextPath("/r/abc123def456?from=invite#canvas")).toBe("/r/abc123def456?from=invite#canvas");
  });

  it.each([undefined, 3, "https://outside.example", "//outside.example", "/\\outside.example", "/\t/outside.example", "/path/..//outside.example", "/%2Foutside.example", "/%5Coutside.example"])(
    "falls back to the dashboard for %s",
    (value) => {
      expect(safeNextPath(value)).toBe("/dashboard");
    },
  );
});
