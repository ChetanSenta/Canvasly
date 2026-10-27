"use client";

import { useEffect, useMemo } from "react";
import {
  ArrowDown, ArrowUp, ChevronLeft, Copy, ChevronsDown,
  ChevronsUp, Lock, Trash2,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { normalizeSloppiness, SLOPPINESS_OPTIONS, useUIStore, type ToolType } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { applyStyleToSelection, deleteSelection, duplicateSelection, layerAction } from "@/lib/actions";

const STROKE_COLORS = ["#1f2937", "#ef4444", "#f97316", "#f59e0b", "#22c55e", "#0ea5e9", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#14b8a6", "#ffffff"];
const FILL_COLORS = ["transparent", "#ffffff", "#e5e5e5", "#fef08a", "#fef3c7", "#fce7f3", "#fbcfe8", "#d1fae5", "#bef264", "#bae6fd", "#c7d2fe", "#e9d5ff"];

/** Font controls for text elements. */
const FONT_SIZES = [14, 16, 20, 28, 40] as const;

type StylePatch = Partial<Pick<BoardElement, "stroke" | "fill" | "strokeWidth" | "strokeStyle" | "edges" | "sloppiness" | "opacity">>;

/** Which style sections make sense for a given tool / element type. */
type ElementKind = "shape" | "line" | "pen" | "text" | "image";

function kindForTool(tool: ToolType): ElementKind | null {
  switch (tool) {
    case "rectangle": case "diamond": case "ellipse": case "library":
      return "shape";
    case "line": case "arrow":
      return "line";
    case "pencil":
      return "pen";
    case "text":
      return "text";
    case "image":
      return "image";
    default:
      return null; // select/hand/laser/eraser: no draw defaults to show
  }
}

function kindForElement(el: BoardElement): ElementKind {
  if (el.type === "text") return "text";
  if (el.type === "image") return "image";
  if (el.type === "line" || el.type === "arrow") return "line";
  return "shape";
}

function ColorSwatchGrid({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (color: string) => void; label: string }) {
  return (
    <div className="grid grid-cols-6 gap-2">
      {colors.map((color) => {
        const active = value === color;
        return (
          <button key={color} type="button" onClick={() => onChange(color)} aria-label={`${label} ${color === "transparent" ? "transparent" : color}`} aria-pressed={active} title={color === "transparent" ? "Transparent" : color}
            className={`h-7 w-7 rounded-full border-2 border-border transition-transform hover:scale-110 ${color === "transparent" ? "checkerboard" : ""} ${active ? "ring-2 ring-surface ring-offset-2 ring-offset-text-strong" : ""}`}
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
        <button key={item} type="button" onClick={() => onChange(item)} aria-pressed={value === item} className={`flex-1 rounded-full px-2 py-2 text-xs font-medium capitalize transition-colors ${value === item ? "border-2 border-border-active text-text-strong" : "border-2 border-transparent bg-surface-2 text-text-muted hover:text-text-strong"}`}>
          {labels?.[item] ?? item}
        </button>
      ))}
    </div>
  );
}

function LayerOrderButtons({ disabled }: { disabled: boolean }) {
  const buttons = [
    ["back", "Send to back", ChevronsDown, "⌥["],
    ["backward", "Send backward", ArrowDown, "["],
    ["forward", "Bring forward", ArrowUp, "]"],
    ["front", "Bring to front", ChevronsUp, "⌥]"],
  ] as const;
  return <div className="grid grid-cols-4 gap-2">{buttons.map(([mode, label, Icon, key]) => (
    <button key={mode} type="button" onClick={() => layerAction(mode)} disabled={disabled} aria-label={`${label} (${key})`} title={`${label} (${key})}`}
      className="flex h-9 items-center justify-center rounded-xl bg-surface-2 text-text-muted transition-colors hover:bg-surface-active hover:text-text-strong disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-text-muted/40 disabled:hover:bg-surface-2">
      <Icon className="h-4 w-4" />
    </button>
  ))}</div>;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <span className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted">{children}</span>;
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

  // What are we styling? An explicit selection wins; otherwise the armed
  // drawing tool decides which sections matter.
  const kind: ElementKind | null = editingSelection
    ? selected.every((el) => kindForElement(el) === kindForElement(first))
      ? kindForElement(first)
      : "shape" // mixed selection: show the superset of shape controls
    : kindForTool(activeTool);
  const allText = kind === "text";
  const imagesOnly = kind === "image";
  const isPen = kind === "pen";
  const isLine = kind === "line";

  const setStyle = (patch: StylePatch) => {
    updateSettings(patch);
    if (editingSelection) applyStyleToSelection(patch);
  };
  const allMatch = <K extends keyof BoardElement>(key: K, value: unknown) => !editingSelection || selected.every((el) => el[key] === value);

  // Ctrl/Cmd+. toggles the panel from anywhere.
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

  // Nothing to show (select/hand/laser/eraser with no selection): hide.
  if (!isOpen || kind === null) return null;

  const showStroke = !imagesOnly;
  const showFill = !allText && !imagesOnly && !isLine && !isPen;
  const showWidth = !imagesOnly && !isPen; // pen width follows freehand flow
  const showStyle = !imagesOnly && !isPen;
  const showEdges = !allText && !imagesOnly && (kind === "shape");
  const showSloppiness = !allText && !imagesOnly && kind === "shape";
  const showFont = allText;

  return (
    <aside
      className="fixed left-4 top-[4.5rem] z-panel w-65 animate-in fade-in-0 slide-in-from-left-2 duration-200 max-md:inset-x-0 max-md:bottom-16 max-md:left-0 max-md:top-auto max-md:z-bottombar max-md:w-auto max-md:translate-x-0 max-md:slide-in-from-bottom-2 max-md:rounded-t-3xl"
      aria-label="Tool settings"
    >
      <div
        className="flex max-h-[calc(100vh-9.5rem)] w-65 flex-col rounded-3xl bg-surface p-4 text-text-strong shadow-panel max-md:max-h-[70vh] max-md:w-auto max-md:rounded-b-none"
      >
        <header className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setToolSettingsOpen(false)}
            aria-label="Collapse tool settings"
            title="Collapse (Ctrl/Cmd+.)"
            className="group flex items-center gap-1 rounded-lg py-1 pl-1 pr-2 text-base font-semibold transition-colors hover:text-text-strong"
          >
            <ChevronLeft className="h-4 w-4 text-text-muted transition-transform group-hover:-translate-x-0.5" />
            Tool Settings
          </button>
          <div className="flex gap-1">
            <button type="button" onClick={duplicateSelection} disabled={!editingSelection} aria-label="Duplicate selection (Ctrl/Cmd+D)" title="Duplicate (Ctrl/Cmd+D)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text-strong disabled:cursor-not-allowed disabled:text-text-muted/35 disabled:hover:bg-transparent">
              <Copy className="h-[18px] w-[18px]" />
            </button>
            <button type="button" onClick={deleteSelection} disabled={!editingSelection} aria-label="Delete selection (Del)" title="Delete (Del)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-danger transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:text-danger/35 disabled:hover:bg-transparent">
              <Trash2 className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>

        <div className="-mr-2 space-y-4 overflow-y-auto pr-2 pb-1">
          {showStroke && <section className="space-y-2"><SectionLabel>Stroke</SectionLabel><ColorSwatchGrid colors={STROKE_COLORS} value={effective.stroke} onChange={(stroke) => setStyle({ stroke })} label="Stroke color" /></section>}
          {showFill && <section className="space-y-2"><SectionLabel>Fill</SectionLabel><ColorSwatchGrid colors={FILL_COLORS} value={effective.fill} onChange={(fill) => setStyle({ fill })} label="Fill color" /></section>}
          {showWidth && (
            <section className="space-y-2">
              <SectionLabel>Stroke width</SectionLabel>
              <div className="flex gap-2">{[1, 2, 4, 8].map((width) => (
                <button key={width} type="button" onClick={() => setStyle({ strokeWidth: width })} aria-label={`Stroke width ${width}`} aria-pressed={effective.strokeWidth === width && allMatch("strokeWidth", width)}
                  className={`flex h-9 flex-1 items-center justify-center rounded-full bg-surface-2 transition-colors ${effective.strokeWidth === width && allMatch("strokeWidth", width) ? "border-2 border-border-active" : ""}`}>
                  <span className="w-5 rounded-full bg-text-strong" style={{ height: width }} />
                </button>
              ))}</div>
              {showStyle && <SegmentedControl values={["solid", "dashed", "dotted"] as const} value={effective.strokeStyle} onChange={(strokeStyle) => setStyle({ strokeStyle })} />}
            </section>
          )}
          {showEdges && <section className="space-y-2"><SectionLabel>Edges</SectionLabel><SegmentedControl values={["straight", "rounded"] as const} value={effective.edges} onChange={(edges) => setStyle({ edges })} labels={{ straight: "Sharp", rounded: "Round" }} /></section>}
          {showSloppiness && (
            <section className="space-y-2">
              <SectionLabel>Sloppiness</SectionLabel>
              <div className="flex gap-2">{SLOPPINESS_OPTIONS.map(({ value, label }) => {
                const active = !mixedSloppiness && effectiveSloppiness === value;
                return <button key={value} type="button" onClick={() => setStyle({ sloppiness: value })} aria-label={label} aria-pressed={active}
                  className={`flex-1 rounded-full px-2 py-2 text-xs font-medium transition-colors ${active ? "border-2 border-border-active bg-surface-active text-text-strong" : "border-2 border-transparent bg-surface-2 text-text-muted hover:text-text-strong"}`}>{label}</button>;
              })}</div>
            </section>
          )}
          {showFont && (
            <section className="space-y-2">
              <SectionLabel>Font size</SectionLabel>
              <div className="flex gap-2">{FONT_SIZES.map((size) => (
                <button key={size} type="button"
                  onClick={() => {
                    updateSettings({ fontSize: size });
                    if (editingSelection) applyStyleToSelection({ fontSize: size });
                  }}
                  aria-label={`Font size ${size}`} aria-pressed={effective.fontSize === size}
                  className={`flex h-9 flex-1 items-center justify-center rounded-full bg-surface-2 text-xs font-medium transition-colors ${effective.fontSize === size ? "border-2 border-border-active text-text-strong" : "text-text-muted hover:text-text-strong"}`}>
                  {size}
                </button>
              ))}</div>
            </section>
          )}
          {!imagesOnly && (
            <section className="space-y-2">
              <div className="flex items-center justify-between"><SectionLabel>Opacity</SectionLabel><span className="text-xs text-text-muted">{Math.round(effective.opacity * 100)}%</span></div>
              <Slider value={[effective.opacity * 100]} onValueChange={([value]) => setStyle({ opacity: value / 100 })} min={0} max={100} step={1} aria-label="Opacity" />
            </section>
          )}
          <section className="space-y-2">
            <SectionLabel>Layer order</SectionLabel>
            <LayerOrderButtons disabled={!editingSelection} />
          </section>
          {editingSelection && (
            <p className="flex items-center gap-1.5 text-xs text-text-muted">
              <Lock className="h-3.5 w-3.5" aria-hidden />
              Right-click an object for lock, copy &amp; paste.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
