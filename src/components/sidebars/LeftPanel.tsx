"use client";

import { useUIStore } from "@/lib/store/uiStore";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Slider } from "@/components/ui/slider";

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

  const isText = activeTool === "text";
  const isSelect = activeTool === "select";

  // Hide entirely if hand or laser or eraser
  if (activeTool === "hand" || activeTool === "laser" || activeTool === "eraser" || activeTool === "image") {
    return null;
  }

  return (
    <div className={`absolute top-4 left-4 z-40 flex items-start ${!isOpen && "-translate-x-full"}`}>
      <div className={`bg-surface border border-border shadow-lg rounded-2xl w-64 max-h-[85vh] overflow-y-auto flex flex-col transition-transform duration-300 ${!isOpen ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-semibold text-text-strong">Tool Settings</h2>
          <p className="text-[11px] text-text-muted mt-1 leading-snug">Fine-tune the active tool without leaving the canvas.</p>
        </div>

        <div className="p-4 space-y-6">
          {/* Stroke - Common */}
          <section className="space-y-3">
            <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Stroke</label>
            <div className="grid grid-cols-6 gap-2">
              {STROKE_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => updateSettings({ stroke: c })}
                  aria-label={`Stroke color ${c}`}
                  aria-pressed={settings.stroke === c}
                  className={`color-swatch ${settings.stroke === c ? "active" : ""}`}
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
            </div>
          </section>

          {/* Fill - Non-text */}
          {!isText && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Fill</label>
              <div className="grid grid-cols-6 gap-2">
                {FILL_COLORS.map((c, i) => (
                  <button
                    key={i}
                    onClick={() => updateSettings({ fill: c })}
                    aria-label={`Fill color ${c === "transparent" ? "transparent" : c}`}
                    aria-pressed={settings.fill === c}
                    className={`bg-swatch ${c === "transparent" ? "checkerboard" : ""} ${settings.fill === c ? "active" : ""}`}
                    style={{ backgroundColor: c !== "transparent" ? c : undefined }}
                    title={c === "transparent" ? "Transparent" : c}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Stroke Width & Style */}
          {!isText && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Stroke width</label>
              <div className="flex gap-2">
                {[1, 2, 4, 8].map(w => (
                  <button
                    key={w}
                    onClick={() => updateSettings({ strokeWidth: w })}
                    aria-label={`Stroke width ${w}`}
                    aria-pressed={settings.strokeWidth === w}
                    className={`flex-1 h-8 bg-surface-2 rounded-lg flex items-center justify-center border-2 transition-colors ${settings.strokeWidth === w ? "border-border-active bg-surface-active" : "border-transparent hover:border-border"}`}
                  >
                    <div className="bg-text-strong w-4 rounded-full" style={{ height: w }} />
                  </button>
                ))}
              </div>

              <div className="flex gap-2 mt-2">
                {(["solid", "dashed", "dotted"] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => updateSettings({ strokeStyle: s })}
                    aria-label={`Stroke style ${s}`}
                    aria-pressed={settings.strokeStyle === s}
                    className={`flex-1 h-8 bg-surface-2 rounded-lg text-xs font-medium border-2 capitalize ${settings.strokeStyle === s ? "border-border-active bg-surface-active text-text-strong" : "border-transparent hover:border-border text-text-muted"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Edges & Sloppiness for Shapes */}
          {(activeTool === "rectangle" || activeTool === "diamond" || isSelect) && !isText && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Edges</label>
              <div className="flex gap-2">
                <button
                  onClick={() => updateSettings({ edges: "straight" })}
                  className={`flex-1 py-1.5 bg-surface-2 rounded-lg text-xs font-medium border-2 ${settings.edges === "straight" ? "border-border-active text-text-strong" : "border-transparent text-text-muted"}`}
                >
                  Sharp
                </button>
                <button
                  onClick={() => updateSettings({ edges: "rounded" })}
                  className={`flex-1 py-1.5 bg-surface-2 rounded-lg text-xs font-medium border-2 ${settings.edges === "rounded" ? "border-border-active text-text-strong" : "border-transparent text-text-muted"}`}
                >
                  Round
                </button>
              </div>
            </section>
          )}

          {/* Sloppiness */}
          {!isText && (
            <section className="space-y-3">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Sloppiness</label>
              <div className="flex gap-2">
                {([
                  { val: 0, label: "Smooth" },
                  { val: 1, label: "Natural" },
                  { val: 2, label: "Rough" }
                ] as const).map(s => (
                  <button
                    key={s.val}
                    onClick={() => updateSettings({ sloppiness: s.val })}
                    className={`flex-1 py-1.5 bg-surface-2 rounded-lg text-[11px] font-medium border-2 ${settings.sloppiness === s.val ? "border-border-active text-text-strong" : "border-transparent text-text-muted"}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Opacity */}
          <section className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase">Opacity</label>
              <span className="text-xs text-text-muted">{Math.round(settings.opacity * 100)}%</span>
            </div>
            <Slider
              value={[settings.opacity * 100]}
              onValueChange={([val]) => updateSettings({ opacity: val / 100 })}
              max={100} min={10} step={1}
            />
          </section>

          {/* Text Settings */}
          {isText && (
            <section className="space-y-4">
              <label className="text-xs font-semibold text-text-strong tracking-wide uppercase block">Font</label>
              <select
                className="w-full bg-surface-2 border border-border text-sm p-2 rounded-lg outline-none focus:ring-2 focus:ring-border-active"
                value={settings.fontFamily}
                onChange={e => updateSettings({ fontFamily: e.target.value })}
              >
                <option value="Inter">Inter (Sans)</option>
                <option value="Courier New">Courier (Mono)</option>
                <option value="Comic Sans MS">Handdrawn</option>
              </select>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-[11px] text-text-muted uppercase">Size</label>
                  <span className="text-xs text-text-strong">{settings.fontSize}px</span>
                </div>
                <Slider
                  value={[settings.fontSize]}
                  onValueChange={([val]) => updateSettings({ fontSize: val })}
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
