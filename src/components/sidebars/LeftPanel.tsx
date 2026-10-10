"use client";

import { useUIStore } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { applyStyleToSelection } from "@/lib/actions";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Slider } from "@/components/ui/slider";

type StylePatch = Partial<
  Pick<
    BoardElement,
    | "stroke"
    | "fill"
    | "strokeWidth"
    | "strokeStyle"
    | "edges"
    | "sloppiness"
    | "opacity"
    | "fontSize"
    | "fontFamily"
  >
>;

const STROKE_COLORS = [
  "#1f2937", "#ef4444", "#f97316", "#f59e0b",
  "#22c55e", "#0ea5e9", "#3b82f6", "#6366f1",
  "#a855f7", "#ec4899", "#14b8a6", "#ffffff"
];

const FILL_COLORS = [
  "transparent", "#ffffff", "#e5e5e5", "#fef08a",
  "#fef3c7", "#fce7f3", "#fbcfe8", "#d1fae5",
  "#bef264", "#bae6fd", "#c7d2fe", "#e9d5ff"
];

export function LeftPanel() {
  const [isOpen, setIsOpen] = useState(true);
  const activeTool = useUIStore((s) => s.activeTool);
  const settings = useUIStore((s) => s.toolSettings);
  const updateSettings = useUIStore((s) => s.updateToolSettings);
  const selectedIds = useUIStore((s) => s.selectedIds);
  const elements = useElementStore((s) => s.elements);

  const isText = activeTool === "text";
  const isSelect = activeTool === "select";

  // Phase 6: with a live selection the panel restyles the selected elements;
  // without one it edits the defaults used for the next draw.
  const editingSelection = isSelect && selectedIds.length > 0;
  const selectedEls = editingSelection
    ? elements.filter((el) => selectedIds.includes(el.id))
    : [];
  const first = selectedEls[0];

  // Font controls show for the text tool AND when a text element is selected
  const showFonts = isText || (editingSelection && first?.type === "text");
  const fontEff =
    editingSelection && first?.type === "text"
      ? { fontSize: first.fontSize ?? 20, fontFamily: first.fontFamily ?? "Inter" }
      : settings;

  // Effective values: first selected element's style (mixed → aria-pressed off)
  const eff = editingSelection && first
    ? {
        stroke: first.stroke,
        fill: first.fill,
        strokeWidth: first.strokeWidth,
        strokeStyle: first.strokeStyle,
        edges: first.edges,
        sloppiness: first.sloppiness,
        opacity: first.opacity,
      }
    : settings;
  const allMatch = <K extends keyof BoardElement>(key: K, value: unknown): boolean =>
    !editingSelection || selectedEls.every((el) => el[key] === value);

  // Fill/edges/sloppiness only matter for closed shapes
  const hasClosedShape =
    !editingSelection ||
    selectedEls.some((el) => el.type === "rectangle" || el.type === "diamond" || el.type === "ellipse");

  // Images carry no stroke/fill — image-only selections show just opacity
  const imagesOnly =
    editingSelection && selectedEls.length > 0 && selectedEls.every((el) => el.type === "image");

  /** Persist the default AND apply to the live selection (one Yjs tx). */
  const setStyle = (patch: StylePatch) => {
    updateSettings(patch);
    if (editingSelection) applyStyleToSelection(patch);
  };

  // Hide entirely if hand or laser or eraser
  if (activeTool === "hand" || activeTool === "laser" || activeTool === "eraser" || activeTool === "image") {
    return null;
  }

  return (
    <div className={`absolute top-4 left-4 z-40 flex items-start ${!isOpen && "-translate-x-full"}`}>
      <div className={`bg-surface border border-border shadow-lg rounded-2xl w-64 max-h-[85vh] overflow-y-auto flex flex-col transition-transform duration-300 ${!isOpen ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-semibold text-text-strong">
            {editingSelection ? "Selection" : "Tool Settings"}
          </h2>
          <p className="text-[11px] text-text-muted mt-1 leading-snug">
            {editingSelection
              ? `${selectedEls.length} element${selectedEls.length === 1 ? "" : "s"} selected — changes apply to the selection and become the new defaults.`
              : "Fine-tune the active tool without leaving the canvas."}
          </p>
        </div>

        <div className="p-4 space-y-6">
          {/* Stroke - Common */}
          {!imagesOnly && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Stroke</label>
              <div className="grid grid-cols-6 gap-2">
                {STROKE_COLORS.map(c => (
                  <button
                    key={c}
                    onClick={() => setStyle({ stroke: c })}
                    aria-label={`Stroke color ${c}`}
                    aria-pressed={eff.stroke === c && allMatch("stroke", c)}
                    className={`color-swatch ${eff.stroke === c && allMatch("stroke", c) ? "active" : ""}`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Fill - Non-text, closed shapes only */}
          {!isText && hasClosedShape && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Fill</label>
              <div className="grid grid-cols-6 gap-2">
                {FILL_COLORS.map((c, i) => {
                  const active = eff.fill === c && allMatch("fill", c);
                  return (
                    <button
                      key={i}
                      onClick={() => setStyle({ fill: c })}
                      aria-label={`Fill color ${c === "transparent" ? "transparent" : c}`}
                      aria-pressed={active}
                      className={`bg-swatch ${c === "transparent" ? "checkerboard" : ""} ${active ? "active" : ""}`}
                      style={{ backgroundColor: c !== "transparent" ? c : undefined }}
                      title={c === "transparent" ? "Transparent" : c}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {/* Stroke Width & Style */}
          {!isText && !imagesOnly && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Stroke width</label>
              <div className="flex gap-2">
                {[1, 2, 4, 8].map(w => {
                  const active = eff.strokeWidth === w && allMatch("strokeWidth", w);
                  return (
                    <button
                      key={w}
                      onClick={() => setStyle({ strokeWidth: w })}
                      aria-label={`Stroke width ${w}`}
                      aria-pressed={active}
                      className={`flex-1 h-8 bg-surface-2 rounded-lg flex items-center justify-center border-2 transition-colors ${active ? "border-border-active bg-surface-active" : "border-transparent hover:border-border"}`}
                    >
                      <div className="bg-text-strong w-4 rounded-full" style={{ height: w }} />
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 mt-2">
                {(["solid", "dashed", "dotted"] as const).map(s => {
                  const active = eff.strokeStyle === s && allMatch("strokeStyle", s);
                  return (
                    <button
                      key={s}
                      onClick={() => setStyle({ strokeStyle: s })}
                      aria-label={`Stroke style ${s}`}
                      aria-pressed={active}
                      className={`flex-1 h-8 bg-surface-2 rounded-lg text-xs font-medium border-2 capitalize ${active ? "border-border-active bg-surface-active text-text-strong" : "border-transparent hover:border-border text-text-muted"}`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Edges & Sloppiness for Shapes */}
          {(activeTool === "rectangle" || activeTool === "diamond" || isSelect) && !isText && hasClosedShape && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Edges</label>
              <div className="flex gap-2">
                {(["straight", "rounded"] as const).map(e => {
                  const label = e === "straight" ? "Sharp" : "Round";
                  const active = eff.edges === e && allMatch("edges", e);
                  return (
                    <button
                      key={e}
                      onClick={() => setStyle({ edges: e })}
                      aria-pressed={active}
                      className={`flex-1 py-1.5 bg-surface-2 rounded-lg text-xs font-medium border-2 ${active ? "border-border-active text-text-strong" : "border-transparent text-text-muted"}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Sloppiness */}
          {!isText && hasClosedShape && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Sloppiness</label>
              <div className="flex gap-2">
                {([
                  { val: 0, label: "Smooth" },
                  { val: 1, label: "Natural" },
                  { val: 2, label: "Rough" }
                ] as const).map(s => {
                  const active = eff.sloppiness === s.val && allMatch("sloppiness", s.val);
                  return (
                    <button
                      key={s.val}
                      onClick={() => setStyle({ sloppiness: s.val })}
                      aria-pressed={active}
                      className={`flex-1 py-1.5 bg-surface-2 rounded-lg text-[11px] font-medium border-2 ${active ? "border-border-active text-text-strong" : "border-transparent text-text-muted"}`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Opacity */}
          <section className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Opacity</label>
              <span className="text-xs text-text-muted">{Math.round(eff.opacity * 100)}%</span>
            </div>
            <Slider
              value={[eff.opacity * 100]}
              onValueChange={([val]) => setStyle({ opacity: val / 100 })}
              max={100} min={10} step={1}
            />
          </section>

          {/* Text Settings */}
          {showFonts && (
            <section className="space-y-4">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase block">Font</label>
              <select
                className="w-full bg-surface-2 border border-border text-sm p-2 rounded-lg outline-none focus:ring-2 focus:ring-border-active"
                value={fontEff.fontFamily}
                onChange={e => setStyle({ fontFamily: e.target.value })}
              >
                <option value="Inter">Inter (Sans)</option>
                <option value="Courier New">Courier (Mono)</option>
                <option value="Comic Sans MS">Handdrawn</option>
              </select>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-[11px] text-text-muted uppercase">Size</label>
                  <span className="text-xs text-text-strong">{fontEff.fontSize}px</span>
                </div>
                <Slider
                  value={[fontEff.fontSize]}
                  onValueChange={([val]) => setStyle({ fontSize: val })}
                  max={72} min={10} step={1}
                />
              </div>
            </section>
          )}
        </div>
      </div>

      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? "Collapse tool settings" : "Expand tool settings"}
        aria-expanded={isOpen}
        className="w-6 h-12 bg-surface border border-border rounded-r-xl flex items-center justify-center hover:bg-surface-2 shadow-md translate-y-16"
      >
        {isOpen ? (
          <ChevronLeft className="w-4 h-4 text-text-muted" />
        ) : (
          <ChevronRight className="w-4 h-4 text-text-muted" />
        )}
      </button>
    </div>
  );
}
