"use client";
/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 7: React UI + hotkeys
   ===================================================================== */
import { useLayoutEffect, useRef, useState, type DragEvent } from "react";
import { X } from "lucide-react";
import { Tabs } from "@base-ui/react/tabs";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { CanvasAdapter } from "./types";
import { SHAPES, SHAPE_MAP, CATEGORIES, type Category } from "./shapes";
import { DIAGRAMS, SAMPLE_SQL, sqlToSchema } from "./diagrams";
import { insertShape, insertDiagram, LIB_DND_MIME } from "./insert";
import { DEVELOPER_COMPONENTS, insertDeveloperComponent } from "./developer";

export function ShapeIcon({ id, size = 40 }: { id: string; size?: number }) {
  const def = SHAPE_MAP[id] ?? SHAPE_MAP.rectangle;
  const r = def.ratio, w = r >= 1 ? 30 : 30 * r, h = r >= 1 ? 30 / r : 30;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <g transform={`translate(${(40 - w) / 2} ${(40 - h) / 2})`}>
        <path d={def.path(w, h)} fill={def.strokeOnly ? "none" : "currentColor"} fillOpacity={0.12}
          stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function LibraryPanel({
  adapter, open, onClose, onArmShape, initialTab = "shapes",
}: {
  adapter: CanvasAdapter;
  open: boolean;
  onClose: () => void;
  /** Arm the draw tool with this shape (null disarms). If omitted, clicking inserts at viewport center. */
  onArmShape?: (shapeId: string | null) => void;
  initialTab?: "shapes" | "diagrams" | "components";
}) {
  const [tab, setTab] = useState<"shapes" | "diagrams" | "components">(initialTab);
  const [dragging, setDragging] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "All">("All");
  const [sql, setSql] = useState(SAMPLE_SQL);
  const [erOpen, setErOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const headerRef = useRef<HTMLElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState<number>();
  const query = q.trim().toLowerCase();

  useLayoutEffect(() => {
    if (!open) return;
    const header = headerRef.current;
    const controls = controlsRef.current;
    const list = listRef.current;
    if (!header || !controls || !list) return;
    const measure = () => setContentHeight(header.offsetHeight + controls.offsetHeight + list.offsetHeight + 2);
    measure();
    const observer = new ResizeObserver(measure);
    [header, controls, list].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [open, tab]);

  const drag = (kind: "shape" | "diagram", id: string) => (e: DragEvent) => {
    e.dataTransfer.setData(LIB_DND_MIME, JSON.stringify({ kind, id }));
    e.dataTransfer.effectAllowed = "copy";
    setDragging(true);
  };
  const runER = () => {
    try {
      if (!sqlToSchema(sql).length) throw new Error("No CREATE TABLE statements found.");
      insertDiagram(adapter, "er", undefined, { sql });
      setErr(null); onClose();
    } catch (e) { setErr((e as Error).message); }
  };

  const shapes = SHAPES.filter((shape) => (cat === "All" || shape.category === cat) && shape.name.toLowerCase().includes(query));
  const diagrams = DIAGRAMS.filter((diagram) => diagram.name.toLowerCase().includes(query));
  const components = DEVELOPER_COMPONENTS.filter((component) => component.name.toLowerCase().includes(query));
  const empty = { shapes: shapes.length, diagrams: diagrams.length, components: components.length }[tab] === 0;
  const rowClass = "control-motion flex w-full items-center gap-3 rounded-[var(--library-inner-radius)] border border-border bg-background px-3 py-2 text-left transition-colors hover:border-border-strong hover:bg-surface-2 active:bg-surface-active";
  const addClass = "flex min-h-8 shrink-0 items-center rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-text-strong";

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideClose
        fallbackFocusId="library-trigger"
        overlayClassName={dragging ? "bg-transparent !pointer-events-none" : "bg-transparent"}
        onOpenAutoFocus={(event) => {
          if (searchRef.current) { event.preventDefault(); searchRef.current.focus({ preventScroll: true }); }
        }}
        onDragEnd={() => setDragging(false)}
        className="library-panel left-auto flex min-h-0 max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden bg-surface p-0 text-text-strong shadow-panel"
        style={{ height: contentHeight }}
      >
        <header ref={headerRef} className="flex shrink-0 items-start justify-between gap-2 px-4 pb-3 pt-4">
          <div className="min-w-0">
            <DialogTitle className="text-xl font-semibold tracking-tight text-text-strong">Library</DialogTitle>
            <DialogDescription className="mt-1 text-xs leading-4 text-text-muted">
              {tab === "shapes" ? "Click to draw · Drag to place · Enter to insert" : tab === "diagrams" ? "Insert a diagram or drag it onto the canvas." : "Choose a component to add it to the canvas."}
            </DialogDescription>
          </div>
          <button type="button" onClick={onClose} aria-label="Close library"
            className="dialog-close-control control-motion rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text-strong">
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <Tabs.Root value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
          <div ref={controlsRef} className="shrink-0 space-y-2 px-4 pb-3">
            <Tabs.List aria-label="Library categories" className="flex h-10 rounded-full bg-surface-2 p-1 text-sm text-text-muted">
              {(["shapes", "diagrams", "components"] as const).map((value) => (
                <Tabs.Tab key={value} value={value}
                  className={`min-w-0 flex-1 rounded-full px-1.5 capitalize transition-colors ${tab === value ? "bg-surface font-medium text-text-strong shadow-sm" : "hover:text-text-strong"}`}>
                  {value}
                </Tabs.Tab>
              ))}
            </Tabs.List>
            <div className="relative">
              <input ref={searchRef} type="text" value={q} onChange={(e) => setQ(e.target.value)}
                aria-label={`Search ${tab}`} placeholder={`Search ${tab}…`}
                className="h-10 w-full rounded-full border border-input bg-background pl-4 pr-11 text-sm text-text-strong placeholder:text-text-muted focus-visible:border-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
              {q && (
                <button type="button" aria-label="Clear search" className="absolute inset-y-1 right-1 grid w-8 place-items-center rounded-full text-text-muted hover:bg-surface-2"
                  onClick={() => { setQ(""); searchRef.current?.focus(); }}>
                  <X aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
            {tab === "shapes" && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {(["All", ...CATEGORIES] as const).map((category) => (
                  <button key={category} type="button" onClick={() => setCat(category)} aria-pressed={cat === category}
                    className={`min-h-7 whitespace-nowrap rounded-full border px-3 text-xs focus-visible:outline-offset-[-2px] ${cat === category ? "border-border-active bg-primary text-primary-foreground" : "border-border bg-surface-2 text-text-muted"}`}>
                    {category}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Tabs.Panel key={tab} value={tab} className="library-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div ref={listRef} className="ms-4 me-2 space-y-2 pt-2 pb-4">
              {empty ? (
                <p role="status" className="break-words rounded-lg px-2 py-4 text-center text-sm text-text-muted">
                  {query ? `No ${tab} match ‘${q.trim()}’` : `No ${tab} to show.`}
                </p>
              ) : tab === "shapes" ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {shapes.map((shape) => (
                    <button key={shape.id} type="button" draggable aria-label={shape.name} title={shape.name} onDragStart={drag("shape", shape.id)}
                      onClick={(event) => {
                        if (onArmShape && event.detail > 0) onArmShape(shape.id);
                        else insertShape(adapter, shape.id);
                        onClose();
                      }}
                      className={`${rowClass} aspect-[1.25] justify-center px-1`}>
                      <ShapeIcon id={shape.id} size={48} />
                    </button>
                  ))}
                </div>
              ) : tab === "diagrams" ? (
                diagrams.map((diagram) => (
                  <div key={diagram.id} draggable onDragStart={drag("diagram", diagram.id)} className="rounded-[var(--library-inner-radius)]">
                    <button type="button" className={`${rowClass} h-16`}
                      aria-expanded={diagram.id === "er" ? erOpen : undefined}
                      onClick={() => diagram.id === "er" ? setErOpen((value) => !value) : insertDiagram(adapter, diagram.id)}>
                      <span className="shrink-0 text-text-muted"><ShapeIcon id={diagram.icon} size={36} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium" title={diagram.name}>{diagram.name}</span>
                        <span className="block truncate text-xs text-text-muted" title={diagram.description}>{diagram.description}</span>
                      </span>
                      <span className={addClass}>{diagram.id === "er" ? (erOpen ? "Hide" : "SQL…") : "Insert"}</span>
                    </button>
                    {diagram.id === "er" && erOpen && (
                      <div className="space-y-2 p-3">
                        <textarea aria-label="SQL table definitions" value={sql} onChange={(e) => { setSql(e.target.value); setErr(null); }}
                          spellCheck={false} rows={9} className="w-full resize-none rounded-lg border border-input bg-background p-2 font-mono text-xs text-text-strong" />
                        {err && <p role="alert" className="break-words text-xs text-danger">{err}</p>}
                        <div className="flex flex-wrap justify-between gap-2">
                          <button type="button" onClick={() => setSql(SAMPLE_SQL)} className={addClass}>Reset example</button>
                          <button type="button" onClick={runER} className={addClass}>Generate</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                components.map((component) => {
                  const Icon = component.icon;
                  return (
                    <button key={component.id} type="button" onClick={() => insertDeveloperComponent(adapter, component)}
                      className={`${rowClass} h-16`}>
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ color: component.color, backgroundColor: component.fill }}>
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium" title={component.name}>{component.name}</span>
                        <span className="block truncate text-xs text-text-muted" title={component.description}>{component.description}</span>
                      </span>
                      <span className={addClass}>Add</span>
                    </button>
                  );
                })
              )}
            </div>
          </Tabs.Panel>
        </Tabs.Root>
      </DialogContent>
    </Dialog>
  );
}
