export const CANVAS_ID = "board-canvas";

/** Keep board shortcuts out of forms, menus, dialogs, and tool controls. */
export function isCanvasShortcut(event: KeyboardEvent): boolean {
  return !event.defaultPrevented && !event.isComposing &&
    (event.target === document.body || event.target === document.getElementById(CANVAS_ID));
}
