"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Check, ChevronDown, ArrowDown, ArrowUp, ChevronLeft, Copy, ChevronsDown,
  ChevronsUp, Trash2,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { boardLabelColor, isBoardLabel, SHAPE_LABEL_FONT } from "@/features/library/render";
import { useThemeStore } from "@/lib/store/themeStore";
import { Slider } from "@/components/ui/slider";
import { defaultToolSettings, normalizeSloppiness, SLOPPINESS_OPTIONS, useUIStore, type ToolType } from "@/lib/store/uiStore";
import { useElementStore, type BoardElement } from "@/lib/store/elementStore";
import { applyStyleToSelection, deleteSelection, duplicateSelection, layerAction } from "@/lib/actions";

const STROKE_COLORS = ["#1f2937", "#ef4444", "#f97316", "#f59e0b", "#22c55e", "#0ea5e9", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#14b8a6", "#ffffff"];
const FILL_COLORS = ["transparent", "#ffffff", "#e5e5e5", "#fef08a", "#fef3c7", "#fce7f3", "#fbcfe8", "#d1fae5", "#bef264", "#bae6fd", "#c7d2fe", "#e9d5ff"];

/** Font controls for text elements. */
const FONT_FAMILIES = ["Inter", "Arial", "Verdana", "Georgia", "Times New Roman", "Courier New"];
const FONT_SIZES = [14, 16, 20, 28, 40] as const;

type StylePatch = Partial<Pick<BoardElement, "stroke" | "fill" | "strokeWidth" | "strokeStyle" | "edges" | "sloppiness" | "opacity" | "fontFamily" | "fontSize">>;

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
      return null; // select/hand/eraser: no draw defaults to show
  }
}

function kindForElement(el: BoardElement): ElementKind {
  if (el.type === "text") return "text";
  if (el.type === "image") return "image";
  if (el.type === "line" || el.type === "arrow") return "line";
  return "shape";
}

const COLOR_NAMES: Record<string, string> = {
  "#1f2937": "Charcoal", "#ef4444": "Red", "#f97316": "Orange",
  "#f59e0b": "Amber", "#22c55e": "Green", "#0ea5e9": "Sky blue",
  "#3b82f6": "Blue", "#6366f1": "Indigo", "#a855f7": "Purple",
  "#ec4899": "Pink", "#14b8a6": "Teal", "#ffffff": "White",
  "#e5e5e5": "Light gray", "#fef08a": "Pale yellow", "#fef3c7": "Cream",
  "#fce7f3": "Pale pink", "#fbcfe8": "Light pink", "#d1fae5": "Mint",
  "#bef264": "Lime", "#bae6fd": "Pale blue", "#c7d2fe": "Periwinkle",
  "#e9d5ff": "Lavender", transparent: "Transparent",
};

function ColorSwatchGrid({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (color: string) => void; label: string }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-[repeat(auto-fit,minmax(1.75rem,1fr))] gap-x-1.5 gap-y-2">
      {colors.map((color) => (
        <label key={color} title={COLOR_NAMES[color]} className="relative flex h-7 w-7 cursor-pointer items-center justify-center">
          <input type="radio" name={name} checked={value === color} onChange={() => onChange(color)}
            aria-label={COLOR_NAMES[color]} className="peer sr-only" />
          <span aria-hidden="true"
            className={`flex h-full w-full items-center justify-center rounded-full border-2 border-border-strong peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring ${color === "transparent" ? "checkerboard" : ""}`}
            style={{ backgroundColor: color === "transparent" ? undefined : color }}
          >
            {value === color && <Check className="h-4 w-4 rounded-full bg-black p-0.5 text-white" />}
          </span>
        </label>
      ))}
    </div>
  );
}

function SegmentedControl<T extends string>({ values, value, onChange, labels }: { values: readonly T[]; value: T; onChange: (value: T) => void; labels?: Partial<Record<T, string>> }) {
  return (
    <div className="flex gap-2">
      {values.map((item) => (
        <button key={item} type="button" onClick={() => onChange(item)} aria-pressed={value === item} className={`min-w-0 flex-1 rounded-full px-1 py-2 text-xs font-medium capitalize transition-colors ${value === item ? "border-2 border-border-active text-text-strong" : "border-2 border-transparent bg-surface-2 text-text-muted hover:text-text-strong"}`}>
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
      className="flex h-9 items-center justify-center rounded-xl bg-surface-2 text-text-muted transition-colors hover:bg-surface-active hover:text-text-strong disabled:cursor-not-allowed disabled:bg-surface-2 disabled:hover:bg-surface-2">
      <Icon aria-hidden="true" className="h-4 w-4" />
    </button>
  ))}</div>;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <span className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted">{children}</span>;
}

export function ToolSettingsPanel() {
  const opacityLabel = useId();
  const labelColorId = useId();
  const [labelPaletteOpen, setLabelPaletteOpen] = useState(false);
  const labelPalette = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (labelPaletteOpen) labelPalette.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [labelPaletteOpen]);
  const theme = useThemeStore((s) => s.theme);
  const fontFamilyId = useId();
  const activeTool = useUIStore((s) => s.activeTool);
  const isOpen = useUIStore((s) => s.toolSettingsOpen);
  const setToolSettingsOpen = useUIStore((s) => s.setToolSettingsOpen);
  const settings = useUIStore((s) => s.toolSettings);
  const updateSettings = useUIStore((s) => s.updateToolSettings);
  const selectedIds = useUIStore((s) => s.selectedIds);
  const elements = useElementStore((s) => s.elements);
  const selected = useMemo(() => {
    if (!selectedIds.length) return [];
    const ids = new Set(selectedIds);
    return elements.filter((element) => ids.has(element.id));
  }, [elements, selectedIds]);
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
  const editingLabels = editingSelection && selected.every(isBoardLabel);
  const defaultFontFamily = editingLabels ? SHAPE_LABEL_FONT : defaultToolSettings.fontFamily;
  const fontFamily = effective.fontFamily || defaultFontFamily;
  const mixedFontFamily = selected.some((element) => (element.fontFamily || defaultFontFamily) !== fontFamily);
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

  // Nothing to show (select/hand/eraser with no selection): hide.
  if (!isOpen || kind === null) return null;

  const showStroke = !imagesOnly;
  const showFill = !allText && !imagesOnly && !isLine && !isPen;
  const showWidth = !imagesOnly && !isPen; // pen width follows freehand flow
  const showStyle = !imagesOnly && !isPen;
  const showEdges = !allText && !imagesOnly && (kind === "shape");
  const showSloppiness = !allText && !imagesOnly && kind === "shape";

  return (
    <aside
      className="fixed left-4 top-[4.5rem] z-panel w-65 animate-in fade-in-0 slide-in-from-left-2 duration-200 max-lg:inset-x-0 max-lg:bottom-37 max-lg:left-0 max-lg:top-auto max-lg:z-bottombar max-lg:w-auto max-lg:translate-x-0 max-lg:slide-in-from-bottom-2 max-lg:rounded-t-3xl"
      aria-label="Tool settings"
    >
      <div
        className="flex max-h-[calc(100dvh-9.5rem)] w-65 flex-col rounded-3xl bg-surface p-4 text-text-strong shadow-panel max-lg:max-h-[calc(100dvh-13rem)] max-lg:w-auto max-lg:rounded-b-none"
      >
        <header className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setToolSettingsOpen(false);
              document.getElementById("tool-settings-trigger")?.focus();
            }}
            aria-label="Tool settings, collapse"
            title="Collapse (Ctrl/Cmd+.)"
            className="group flex items-center gap-1 rounded-lg py-1 pl-1 pr-2 text-base font-semibold transition-colors hover:text-text-strong"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4 text-text-muted transition-transform group-hover:-translate-x-0.5" />
            Tool Settings
          </button>
          <div className="flex gap-1">
            <button type="button" onClick={duplicateSelection} disabled={!editingSelection} aria-label="Duplicate selection (Ctrl/Cmd+D)" title="Duplicate (Ctrl/Cmd+D)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text-strong disabled:cursor-not-allowed disabled:hover:bg-transparent">
              <Copy aria-hidden="true" className="h-[18px] w-[18px]" />
            </button>
            <button type="button" onClick={deleteSelection} disabled={!editingSelection} aria-label="Delete selection (Del)" title="Delete (Del)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-danger transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:text-text-muted disabled:hover:bg-transparent">
              <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>

        <div className="-ms-1 -me-2 min-h-0 space-y-4 overflow-y-auto overscroll-contain ps-1 pe-3 pb-4 [scroll-padding-bottom:1rem] [scrollbar-gutter:stable]">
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
                  className={`min-w-0 flex-1 rounded-full px-1 py-2 text-xs font-medium transition-colors ${active ? "border-2 border-border-active bg-surface-active text-text-strong" : "border-2 border-transparent bg-surface-2 text-text-muted hover:text-text-strong"}`}>{label}</button>;
              })}</div>
            </section>
          )}
          {editingLabels && (() => {
            const background = theme === "dark" ? "#121212" : "#faf9f6";
            const color = boardLabelColor(first, background);
            const mixed = selected.some((element) => boardLabelColor(element, background) !== color);
            const automatic = selected.every((element) => !element.labelColor);

            return (
              <section className="space-y-2">
                <SectionLabel>Label color</SectionLabel>
                <div className="flex items-stretch gap-2">
                  <button type="button" aria-expanded={labelPaletteOpen} aria-controls={labelPaletteOpen ? labelColorId : undefined}
                    aria-label={`Label color: ${mixed ? "Mixed colors" : color.toUpperCase()}`}
                    onClick={() => setLabelPaletteOpen(!labelPaletteOpen)}
                    className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-border-strong bg-surface px-2.5 text-text-strong transition-colors hover:bg-surface-2">
                    {!mixed && <span aria-hidden="true" className="size-5 shrink-0 rounded-md border border-border-strong" style={{ backgroundColor: color }} />}
                    <span className="min-w-0 flex-1 truncate text-left text-xs font-medium">{mixed ? "Mixed colors" : color.toUpperCase()}</span>
                    <ChevronDown aria-hidden="true" className={`size-3.5 shrink-0 ${labelPaletteOpen ? "rotate-180" : ""}`} />
                  </button>
                  <button type="button" aria-pressed={automatic}
                    onClick={() => applyStyleToSelection({ labelColor: undefined })}
                    className="inline-flex min-h-9 min-w-16 shrink-0 items-center justify-center gap-1 rounded-lg border border-border-strong px-2 text-xs font-medium text-text-strong transition-colors hover:bg-surface-2 aria-pressed:border-border-active aria-pressed:bg-surface-active">
                    {automatic && <Check aria-hidden="true" className="size-3.5" />}
                    Auto
                  </button>
                </div>
                {labelPaletteOpen && (
                  <div ref={labelPalette} id={labelColorId} className="space-y-3 rounded-xl border border-border bg-surface-2 p-2.5">
                    <ColorSwatchGrid colors={STROKE_COLORS} value={mixed || automatic ? "" : color}
                      onChange={(labelColor) => applyStyleToSelection({ labelColor })} label="Label color presets" />
                    <form className="space-y-1.5" onSubmit={(event) => {
                      event.preventDefault();
                      const hex = new FormData(event.currentTarget).get("hex");
                      if (typeof hex === "string" && /^#?[0-9a-f]{6}$/i.test(hex)) {
                        applyStyleToSelection({ labelColor: `#${hex.replace(/^#/, "").toLowerCase()}` });
                      }
                    }}>
                      <Label htmlFor={`${labelColorId}-hex`} className="text-xs font-medium text-text-strong">Hex color</Label>
                      <div className="flex gap-2">
                        <input id={`${labelColorId}-hex`} key={mixed ? "mixed" : color} name="hex" type="text" spellCheck={false} autoComplete="off"
                          defaultValue={mixed ? "" : color.toUpperCase()} placeholder="#1F2937"
                          required pattern="#?[0-9A-Fa-f]{6}" maxLength={7}
                          title="Enter six hexadecimal digits, with an optional #"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs text-text-strong" />
                        <button type="submit" className="min-h-9 rounded-lg border border-border-strong bg-surface px-2 text-xs font-medium hover:bg-surface-active">Apply</button>
                      </div>
                    </form>
                  </div>
                )}
              </section>
            );
          })()}
          {(allText || editingLabels) && (
            <section className="space-y-2">
              <Label htmlFor={fontFamilyId} className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted">Font family</Label>
              <Select value={mixedFontFamily ? "" : fontFamily} onValueChange={(fontFamily) => {
                if (editingLabels) applyStyleToSelection({ fontFamily });
                else setStyle({ fontFamily });
              }}>
                <SelectTrigger id={fontFamilyId}>
                  <SelectValue placeholder="Mixed fonts" />
                </SelectTrigger>
                <SelectContent position="popper" collisionPadding={8}>
                  {Array.from(new Set([...(editingLabels ? [SHAPE_LABEL_FONT] : []), ...FONT_FAMILIES, fontFamily])).map((family) => (
                    <SelectItem key={family} value={family}>
                      <span style={{ fontFamily: family }}>{family === SHAPE_LABEL_FONT ? "System sans" : family}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </section>
          )}
          {allText && (
            <section className="space-y-2">
              <SectionLabel>Font size</SectionLabel>
              <div className="flex gap-2">{FONT_SIZES.map((size) => (
                <button key={size} type="button"
                  onClick={() => setStyle({ fontSize: size })}
                  aria-label={`Font size ${size}`} aria-pressed={effective.fontSize === size}
                  className={`flex h-9 flex-1 items-center justify-center rounded-full bg-surface-2 text-xs font-medium transition-colors ${effective.fontSize === size ? "border-2 border-border-active text-text-strong" : "text-text-muted hover:text-text-strong"}`}>
                  {size}
                </button>
              ))}</div>
            </section>
          )}
          {!imagesOnly && (
            <section className="space-y-2">
              <div className="flex items-center justify-between"><span id={opacityLabel} className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">Opacity</span><span className="text-xs text-text-muted">{Math.round(effective.opacity * 100)}%</span></div>
              <Slider value={[effective.opacity * 100]} onValueChange={([value]) => setStyle({ opacity: value / 100 })} min={0} max={100} step={1} thumbProps={{ "aria-labelledby": opacityLabel, "aria-valuetext": `${Math.round(effective.opacity * 100)} percent` }} />
            </section>
          )}
          <section className="space-y-2">
            <SectionLabel>Layer order</SectionLabel>
            <LayerOrderButtons disabled={!editingSelection} />
          </section>
        </div>
      </div>
    </aside>
  );
}
