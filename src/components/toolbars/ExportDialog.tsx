"use client";

import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { exportPNG, exportSVG, exportJSON, importJSON } from "@/lib/export/export";
import { toast } from "@/lib/store/toastStore";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const segBase =
  "flex-1 h-8 bg-surface-2 rounded-lg text-xs font-medium border-2 transition-colors";
const segActive = "border-border-active bg-surface-active text-text-strong";
const segInactive = "border-transparent text-text-muted hover:border-border";
const actionBtn =
  "w-full h-9 rounded-lg bg-surface-2 border border-border text-sm font-medium text-text-strong transition-colors hover:bg-surface-active";

/**
 * Export PNG (1x–4x, white/transparent background), SVG, JSON, and import
 * a JSON board file. Success/failure reports via toasts.
 */
export function ExportDialog({ open, onOpenChange }: ExportDialogProps) {
  const [scale, setScale] = useState<1 | 2 | 3 | 4>(2);
  const [transparent, setTransparent] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const guard = (ok: boolean, done: string) => {
    if (ok) {
      toast(done, "success");
      setStatus(null);
    } else {
      const msg = "Nothing to export yet — draw something first.";
      setStatus(msg);
      toast(msg, "error");
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const count = await importJSON(file);
      toast(`Imported ${count} element${count === 1 ? "" : "s"}`, "success");
      setStatus(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Import failed.";
      setStatus(msg);
      toast(msg, "error");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setStatus(null); onOpenChange(o); }}>
      <DialogContent className="max-h-[85vh] max-w-md gap-5 overflow-y-auto" aria-describedby="export-desc">
        <DialogHeader>
          <DialogTitle>Export &amp; import</DialogTitle>
          <DialogDescription id="export-desc" className="text-text-muted">
            Exports the selection, or the whole board when nothing is selected.
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-text-strong">PNG image</h3>
          <div className="flex gap-2">
            {([1, 2, 3, 4] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScale(s)}
                aria-pressed={scale === s}
                className={`${segBase} ${scale === s ? segActive : segInactive}`}
              >
                {s}x
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setTransparent(false)}
              aria-pressed={!transparent}
              className={`${segBase} ${!transparent ? segActive : segInactive}`}
            >
              White background
            </button>
            <button
              onClick={() => setTransparent(true)}
              aria-pressed={transparent}
              className={`${segBase} ${transparent ? segActive : segInactive}`}
            >
              Transparent
            </button>
          </div>
          <button className={actionBtn} onClick={() => guard(exportPNG({ scale, transparent }), "PNG downloaded.")}>
            Download PNG
          </button>
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-text-strong">Vector &amp; data</h3>
          <button className={actionBtn} onClick={() => guard(exportSVG(), "SVG downloaded.")}>
            Download SVG
          </button>
          <button className={actionBtn} onClick={() => guard(exportJSON(), "JSON downloaded.")}>
            Export JSON
          </button>
          <button className={actionBtn} onClick={() => fileRef.current?.click()}>
            Import JSON…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              void handleImport(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </section>

        <p aria-live="polite" className="min-h-4 text-xs text-text-muted">
          {status}
        </p>
      </DialogContent>
    </Dialog>
  );
}
