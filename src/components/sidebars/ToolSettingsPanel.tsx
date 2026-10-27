"use client";

import { useEffect, useMemo, useRef } from "react";
import { ArrowDown, ArrowUp, Copy, ChevronsDown, ChevronsUp, Trash2, X } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { normalizeSloppiness, SLOPPINESS_OPTIONS, useUIStore } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { applyStyleToSelection, deleteSelection, duplicateSelection, layerAction } from "@/lib/actions";

const STROKE_COLORS = ["#1f2937", "#ef4444", "#f97316", "#f59e0b", "#22c55e", "#0ea5e9", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#14b8a6", "#ffffff"];
const FILL_COLORS = ["transparent", "#ffffff", "#e5e5e5", "#fef08a", "#fef3c7", "#fce7f3", "#fbcfe8", "#d1fae5", "#bef264", "#bae6fd", "#c7d2fe", "#e9d5ff"];
type StylePatch = Partial<Pick<BoardElement, "stroke" | "fill" | "strokeWidth" | "strokeStyle" | "edges" | "sloppiness" | "opacity">>;

function ColorSwatchGrid({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (color: string) => void; label: string }) {
  return (
    <div className="grid grid-cols-6 gap-2">
      {colors.map((color) => {
        const active = value === color;
        return (
          <button key={color} type="button" onClick={() => onChange(color)} aria-label={`${label} ${color === "transparent" ? "transparent" : color}`} aria-pressed={active} title={color === "transparent" ? "Transparent" : color}
            className={`h-7 w-7 rounded-full border-2 border-border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${color === "transparent" ? "checkerboard" : ""} ${active ? "ring-2 ring-surface ring-offset-2 ring-offset-text-strong" : ""}`}
            style={{ backgroundColor: color === "transparent" ? undefined : color }}
          />
        );
      })}
    </div>
  );
}

function SegmentedControl<T extends string>({ values, value, onChange, labels }: { values: readonly T[]; value: T; onChange: (value: T) => void; labels?: Partial<Record<T, string>> }) {
  return (
    <div className="flex gap-2">
      {values.map((item) => (
        <button key={item} type="button" onClick={() => onChange(item)} aria-pressed={value === item} className={`flex-1 rounded-full px-2 py-2 text-xs font-medium capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${value === item ? "border-2 border-border-active text-text-strong" : "border-2 border-transparent bg-surface-2 text-text-muted hover:text-text-strong"}`}>
          {labels?.[item] ?? item}
        </button>
      ))}
    </div>
  );
}

function LayerOrderButtons({ disabled }: { disabled: boolean }) {
  const buttons = [
    ["back", "Send to back", ChevronsDown],
    ["backward", "Send backward", ArrowDown],
    ["forward", "Bring forward", ArrowUp],
    ["front", "Bring to front", ChevronsUp],
  ] as const;
  return <div className="grid grid-cols-4 gap-2">{buttons.map(([mode, label, Icon]) => (
    <button key={mode} type="button" onClick={() => layerAction(mode)} disabled={disabled} aria-label={label} title={label} className="flex h-9 items-center justify-center rounded-xl bg-surface-2 text-text-muted transition hover:bg-surface-active hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-25">
      <Icon className="h-4 w-4" />
    </button>
  ))}</div>;
}

export function ToolSettingsPanel() {
  const activeTool = useUIStore((s) => s.activeTool);
  const isOpen = useUIStore((s) => s.toolSettingsOpen);
  const setToolSettingsOpen = useUIStore((s) => s.setToolSettingsOpen);
  const settings = useUIStore((s) => s.toolSettings);
  const updateSettings = useUIStore((s) => s.updateToolSettings);
  const selectedIds = useUIStore((s) => s.selectedIds);
  const elements = useElementStore((s) => s.elements);
  const selected = useMemo(() => elements.filter((el) => selectedIds.includes(el.id)), [elements, selectedIds]);
  const editingSelection = selected.length > 0;
  const first = selected[0];
  const effective = editingSelection && first ? first : settings;
  const effectiveSloppiness = normalizeSloppiness(effective.sloppiness);
  const mixedSloppiness = editingSelection && selected.some(
    (element) => normalizeSloppiness(element.sloppiness) !== normalizeSloppiness(first?.sloppiness)
  );
  const allText = editingSelection && selected.every((el) => el.type === "text");
  const imagesOnly = editingSelection && selected.every((el) => el.type === "image");
  const selectionKey = selectedIds.join(",");
  const previousSelection = useRef<string | null>(null);
  const setStyle = (patch: StylePatch) => {
    updateSettings(patch);
    if (editingSelection) applyStyleToSelection(patch);
  };
  const allMatch = <K extends keyof BoardElement>(key: K, value: unknown) => !editingSelection || selected.every((el) => el[key] === value);

  useEffect(() => {
    if (selectionKey !== previousSelection.current && selectedIds.length > 0 && !isOpen) {
      setToolSettingsOpen(true);
    }
    previousSelection.current = selectionKey;
  }, [isOpen, selectedIds.length, selectionKey, setToolSettingsOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === ".") {
        event.preventDefault();
        setToolSettingsOpen(!useUIStore.getState().toolSettingsOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setToolSettingsOpen]);

  if (activeTool === "laser" || activeTool === "eraser" || activeTool === "image") return null;

  return (
    <aside className={`fixed left-4 top-4 z-50 w-65 transition-all duration-200 ${isOpen ? "translate-x-0 opacity-100" : "pointer-events-none -translate-x-[calc(100%+1rem)] opacity-0 invisible"}`}>
      <div className="w-65 rounded-3xl bg-surface p-4 text-text-strong shadow-[0_14px_34px_rgba(0,0,0,0.3)]">
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Tool Settings</h2>
          <div className="flex gap-1">
            <button type="button" onClick={duplicateSelection} disabled={!editingSelection} aria-label="Duplicate selection" title="Duplicate selection" className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"><Copy className="h-5 w-5" /></button>
            <button type="button" onClick={deleteSelection} disabled={!editingSelection} aria-label="Delete selection" title="Delete selection" className="flex h-8 w-8 items-center justify-center rounded-lg text-danger hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"><Trash2 className="h-5 w-5" /></button>
            <button type="button" onClick={() => setToolSettingsOpen(false)} aria-label="Hide tool settings" title="Hide tool settings" className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="h-5 w-5" /></button>
          </div>
        </header>
        <div className="space-y-4">
          {!imagesOnly && <section className="space-y-2"><label className="block text-[11px] font-semibold uppercase tracking-wide">Stroke</label><ColorSwatchGrid colors={STROKE_COLORS} value={effective.stroke} onChange={(stroke) => setStyle({ stroke })} label="Stroke color" /></section>}
          {!allText && <section className="space-y-2"><label className="block text-[11px] font-semibold uppercase tracking-wide">Fill</label><ColorSwatchGrid colors={FILL_COLORS} value={effective.fill} onChange={(fill) => setStyle({ fill })} label="Fill color" /></section>}
          {!imagesOnly && <section className="space-y-2"><label className="block text-[11px] font-semibold uppercase tracking-wide">Stroke width</label><div className="flex gap-2">{[1, 2, 4, 8].map((width) => <button key={width} type="button" onClick={() => setStyle({ strokeWidth: width })} aria-label={`Stroke width ${width}`} aria-pressed={effective.strokeWidth === width && allMatch("strokeWidth", width)} className={`flex h-9 flex-1 items-center justify-center rounded-full bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${effective.strokeWidth === width && allMatch("strokeWidth", width) ? "border-2 border-border-active" : ""}`}><span className="w-5 rounded-full bg-text-strong" style={{ height: width }} /></button>)}</div><SegmentedControl values={["solid", "dashed", "dotted"] as const} value={effective.strokeStyle} onChange={(strokeStyle) => setStyle({ strokeStyle })} /></section>}
          {!allText && !imagesOnly && <section className="space-y-2"><label className="block text-[11px] font-semibold uppercase tracking-wide">Edges</label><SegmentedControl values={["straight", "rounded"] as const} value={effective.edges} onChange={(edges) => setStyle({ edges })} labels={{ straight: "Sharp", rounded: "Round" }} /></section>}
          {!allText && !imagesOnly && <section className="space-y-2"><label className="block text-[11px] font-semibold uppercase tracking-wide">Sloppiness</label><div className="flex gap-2">{SLOPPINESS_OPTIONS.map(({ value, label }) => { const active = !mixedSloppiness && effectiveSloppiness === value; return <button key={value} type="button" onClick={() => setStyle({ sloppiness: value })} aria-label={label} aria-pressed={active} className={`flex-1 rounded-full px-2 py-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-2 border-border-active bg-surface-active text-text-strong" : "border-2 border-transparent bg-surface-2 text-text-muted hover:text-text-strong"}`}>{label}</button>; })}</div></section>}
          <section className="space-y-2"><div className="flex items-center justify-between"><label className="text-[11px] font-semibold uppercase tracking-wide">Opacity</label><span className="text-xs text-text-muted">{Math.round(effective.opacity * 100)}%</span></div><Slider value={[effective.opacity * 100]} onValueChange={([value]) => setStyle({ opacity: value / 100 })} min={0} max={100} step={1} aria-label="Opacity" /></section>
          <section className="space-y-2"><label className="block text-[11px] font-semibold uppercase tracking-wide">Layer order</label><LayerOrderButtons disabled={!editingSelection} /></section>
        </div>
      </div>
    </aside>
  );
}
