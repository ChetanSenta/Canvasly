import { describe, it, expect } from "vitest";
import { fitToMax, isImageFile, isValidImageSrc, MAX_IMAGE_DIM } from "./image";

describe("fitToMax", () => {
  it("scales large images down to the cap, preserving aspect", () => {
    const { width, height } = fitToMax(4000, 2000);
    expect(width).toBe(MAX_IMAGE_DIM);
    expect(height).toBe(MAX_IMAGE_DIM / 2);
  });

  it("scales by height when that's the limiting dimension", () => {
    const { width, height } = fitToMax(1000, 4000);
    expect(height).toBe(MAX_IMAGE_DIM);
    expect(width).toBe(MAX_IMAGE_DIM / 4);
  });

  it("never upscales small images", () => {
    expect(fitToMax(64, 32)).toEqual({ width: 64, height: 32 });
  });

  it("guards against degenerate dimensions", () => {
    expect(fitToMax(0, 0)).toEqual({ width: MAX_IMAGE_DIM, height: MAX_IMAGE_DIM });
    expect(fitToMax(-10, 500).width).toBeGreaterThan(0);
  });

  it("keeps at least 1px on extreme aspect ratios", () => {
    const { width, height } = fitToMax(10000, 1);
    expect(width).toBe(MAX_IMAGE_DIM);
    expect(height).toBeGreaterThanOrEqual(1);
  });
});

describe("file/src guards", () => {
  it("accepts image mime types only", () => {
    expect(isImageFile({ type: "image/png" })).toBe(true);
    expect(isImageFile({ type: "image/svg+xml" })).toBe(false);
    expect(isImageFile({ type: "application/pdf" })).toBe(false);
    expect(isImageFile({ type: "text/plain" })).toBe(false);
  });

  it("accepts only data: image sources", () => {
    expect(isValidImageSrc("data:image/png;base64,iVBOR")).toBe(true);
    expect(isValidImageSrc("https://example.com/x.png")).toBe(false);
    expect(isValidImageSrc("data:text/html,<script>")).toBe(false);
    expect(isValidImageSrc("")).toBe(false);
    expect(isValidImageSrc(null)).toBe(false);
    expect(isValidImageSrc(42)).toBe(false);
  });
});
