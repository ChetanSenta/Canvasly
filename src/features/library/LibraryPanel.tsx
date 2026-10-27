"use client";
/* =====================================================================
   SHAPE + DIAGRAM LIBRARY — section 7: React UI + hotkeys
   ===================================================================== */
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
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
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "All">("All");
  const [sql, setSql] = useState(SAMPLE_SQL);
  const [erOpen, setErOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open && (tab === "shapes" || tab === "components")) setTimeout(() => searchRef.current?.focus(), 0); }, [open, tab]);
  // Escape anywhere closes the panel.
  useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [open, onClose]);

  const shapes = useMemo(
    () => SHAPES.filter((s) => (cat === "All" || s.category === cat) && s.name.toLowerCase().includes(q.trim().toLowerCase())),
    [q, cat]
  );
  if (!open) return null;

  const drag = (kind: "shape" | "diagram", id: string) => (e: DragEvent) => {
    e.dataTransfer.setData(LIB_DND_MIME, JSON.stringify({ kind, id }));
    e.dataTransfer.effectAllowed = "copy";
  };
  const runER = () => {
    try {
      if (!sqlToSchema(sql).length) throw new Error("No CREATE TABLE statements found.");
      insertDiagram(adapter, "er", undefined, { sql });
      setErr(null); onClose();
    } catch (e) { setErr((e as Error).message); }
  };

  return (
    <aside
      className="fixed right-4 top-20 z-panel flex h-[min(35rem,calc(100vh-6rem))] w-[26rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-border bg-surface text-text-strong shadow-panel"
    >
      <header className="flex items-start justify-between border-b border-border px-5 pb-3 pt-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold leading-none tracking-[-0.04em] text-text-strong">Library</h2>
          <p className="mt-1.5 text-xs font-normal leading-4 tracking-[-0.01em] text-text-muted">
            Click to draw · drag onto canvas · double-click to insert
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close library"
          className="mt-0 flex h-8 w-8 items-center justify-center rounded-full text-2xl leading-none text-text-muted transition hover:bg-surface-2 hover:text-text-strong"
        >
          ×
        </button>
      </header>

      <div className="px-5 pb-2.5 pt-3">
        <div className="flex rounded-full bg-surface-2 p-1 text-sm text-text-muted shadow-inner">
          {(["shapes", "diagrams", "components"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-full px-3 py-2 capitalize tracking-[-0.02em] transition ${
                tab === t ? "bg-surface font-medium text-text-strong shadow-sm" : "text-text-muted"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === "shapes" ? (
        <div className="flex min-h-0 flex-1 flex-col px-5 pb-4">
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search shapes..."
            className="w-full rounded-full border border-border bg-surface-2 px-4 py-2.5 text-sm text-text-strong placeholder:text-text-muted outline-none ring-0"
          />
          <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {(["All", ...CATEGORIES] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs tracking-[-0.02em] transition ${
                  cat === c ? "border-border-active bg-primary text-primary-foreground" : "border-border bg-surface-2 text-text-muted"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="no-scrollbar mt-3 grid flex-1 content-start grid-cols-4 gap-1 overflow-y-auto">
            {shapes.map((s) => (
              <button
                key={s.id}
                draggable
                title={s.name}
                onDragStart={drag("shape", s.id)}
                onClick={() => (onArmShape ? onArmShape(s.id) : insertShape(adapter, s.id))}
                onDoubleClick={() => { onArmShape?.(null); insertShape(adapter, s.id); }}
                className="group flex aspect-[1.25] flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface-2 p-1 text-text-strong transition hover:border-border-active hover:bg-surface-active"
              >
                <div className="flex h-16 w-16 items-center justify-center text-text-strong">
                  <ShapeIcon id={s.id} size={54} />
                </div>
              </button>
            ))}
            {!shapes.length && <p className="col-span-4 py-8 text-center text-sm text-text-muted">No shapes match.</p>}
          </div>
        </div>
      ) : tab === "diagrams" ? (
        <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto px-5 pb-5 pt-3">
          {DIAGRAMS.map((d) => (
            <div key={d.id} draggable onDragStart={drag("diagram", d.id)}
              onDoubleClick={() => { if (d.id !== "er") insertDiagram(adapter, d.id); }}
              className="rounded-2xl border border-border bg-surface-2 p-3 transition hover:border-border-active">
              <div className="flex items-center gap-3">
                <span className="text-accent"><ShapeIcon id={d.icon} size={36} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{d.name}</div>
                  <div className="truncate text-xs text-text-muted">{d.description}</div>
                </div>
                <button
                  onClick={() => (d.id === "er" ? setErOpen((v) => !v) : insertDiagram(adapter, d.id))}
                  className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90">
                  {d.id === "er" ? (erOpen ? "Hide" : "SQL…") : "Insert"}
                </button>
              </div>
              {d.id === "er" && erOpen && (
                <div className="mt-3">
                  <textarea value={sql} onChange={(e) => { setSql(e.target.value); setErr(null); }} spellCheck={false} rows={9}
                    className="w-full resize-none rounded-xl border border-border bg-surface p-2 font-mono text-[11px] leading-4 text-text-strong outline-none focus:border-border-active" />
                  {err && <p className="mt-1 text-xs text-danger">{err}</p>}
                  <div className="mt-2 flex justify-between">
                    <button onClick={() => setSql(SAMPLE_SQL)} className="text-xs text-text-muted hover:text-text-strong">Reset example</button>
                    <button onClick={runER} className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90">Generate</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="no-scrollbar flex min-h-0 flex-1 flex-col px-5 pb-4 pt-1">
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search components..."
            className="w-full rounded-full border border-border bg-surface-2 px-4 py-2.5 text-sm text-text-strong placeholder:text-text-muted outline-none" />
          <div className="no-scrollbar mt-3 flex-1 space-y-2 overflow-y-auto">
            {DEVELOPER_COMPONENTS.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())).map((component) => {
              const Icon = component.icon;
              return (
                <button key={component.id} onClick={() => insertDeveloperComponent(adapter, component)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface-2 p-3 text-left transition hover:border-border-active hover:bg-surface-active">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ color: component.color, backgroundColor: component.fill }}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{component.name}</span>
                    <span className="block truncate text-xs text-text-muted">{component.description}</span>
                  </span>
                  <span className="text-xs font-medium text-text-strong">+ Add</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
