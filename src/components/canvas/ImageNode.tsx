"use client";

import { Image as KonvaImage } from "react-konva";
import { useImage } from "@/hooks/useImage";
import { elementCenter } from "@/lib/selection";
import type { BoardElement } from "@/lib/store/elementStore";

/**
 * Renders an image element (Phase 11). Rotation follows the same
 * center-pivot pattern as lines/arrows/text; while the data-URL is
 * decoding nothing renders (the selection bbox still shows if selected).
 */
export function ImageNode({
  el,
  dimmed,
  hidden,
}: {
  el: BoardElement;
  dimmed?: boolean;
  hidden?: boolean;
}) {
  const img = useImage(el.src ?? null);
  if (!img) return null;

  const center = elementCenter(el);
  const cullProps = { visible: !hidden, culled: hidden === true };
  const rotProps =
    el.rotation !== 0
      ? {
          rotation: el.rotation,
          x: center.x,
          y: center.y,
          offsetX: center.x,
          offsetY: center.y,
        }
      : {};

  return (
    <KonvaImage
      image={img}
      x={el.x}
      y={el.y}
      width={el.width}
      height={el.height}
      opacity={dimmed ? el.opacity * 0.3 : el.opacity}
      listening={false}
      {...cullProps}
      {...rotProps}
    />
  );
}
