import { nanoid } from "nanoid";
import type { BoardElement } from "@/lib/store/elementStore";
import { useUIStore } from "@/lib/store/uiStore";

/**
 * Image insertion (Phase 11). Files become data-URL elements so they sync,
 * persist, and export like everything else — no blob storage anywhere
 * (rooms are serverless by design).
 */

/** Images larger than this (world units) are scaled down on insert. */
export const MAX_IMAGE_DIM = 480;
export const MAX_IMAGE_FILE_BYTES = 12 * 1024 * 1024;
const RASTER_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];
export const IMAGE_FILE_ACCEPT = RASTER_TYPES.join(",");

export function isImageFile(file: { type: string }): boolean {
  return RASTER_TYPES.includes(file.type);
}

export function isValidImageSrc(src: unknown): src is string {
  return typeof src === "string" && RASTER_TYPES.some((type) => src.startsWith(`data:${type};base64,`));
}

/**
 * Fit natural pixel dimensions into `max` without upscaling — a 4000px
 * photo lands at 480 world units, a 64px icon stays 64.
 */
export function fitToMax(
  naturalWidth: number,
  naturalHeight: number,
  max: number = MAX_IMAGE_DIM
): { width: number; height: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return { width: max, height: max };
  }
  const scale = Math.min(max / naturalWidth, max / naturalHeight, 1);
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  };
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image"));
    img.src = src;
  });
}

/**
 * Load a file and build an image element centered at `at`.
 * Returns null for non-image or undecodable files.
 */
export async function createImageElement(
  file: File,
  at: { x: number; y: number }
): Promise<BoardElement | null> {
  if (!isImageFile(file) || file.size > MAX_IMAGE_FILE_BYTES) return null;
  let src: string;
  let size: { width: number; height: number };
  try {
    src = await readAsDataURL(file);
    const image = await loadImage(src);
    size = fitToMax(image.naturalWidth, image.naturalHeight);
    if (image.naturalWidth > size.width || image.naturalHeight > size.height || file.size > 512 * 1024) {
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.drawImage(image, 0, 0, size.width, size.height);
      src = canvas.toDataURL("image/webp", 0.85);
    }
  } catch {
    return null;
  }
  const { width, height } = size;
  const toolSettings = useUIStore.getState().toolSettings;
  return {
    id: nanoid(10),
    type: "image",
    x: Math.round(at.x - width / 2),
    y: Math.round(at.y - height / 2),
    width,
    height,
    points: null,
    stroke: "transparent", // unused by images (kept for schema validity)
    strokeWidth: 1,
    strokeStyle: "solid",
    fill: "transparent",
    opacity: toolSettings.opacity,
    sloppiness: 1,
    edges: "rounded",
    rotation: 0,
    src,
  };
}
