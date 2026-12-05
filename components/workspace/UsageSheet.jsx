"use client";

import { useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LIMITS } from "@/lib/limits/policy";

const LABELS = { upload: "Uploads", chat: "Questions", summary: "Summaries", export: "AI export previews", widget: "Widget questions" };

function UsageRow({ label, used, limit }) {
  const percent = Math.min(100, limit ? (used / limit) * 100 : 0);
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-4 text-sm"><span>{label}</span><span className="tabular-nums text-muted-foreground">{used} / {limit}</span></div>
    <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} /></div>
  </div>;
}

export function UsageSheet({ selectedId }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setData(null);
    setError("");
    async function load() {
      try {
        const [usageResponse, projectsResponse] = await Promise.all([
          fetch("/api/usage", { cache: "no-store", signal: controller.signal }),
          fetch("/api/projects", { cache: "no-store", signal: controller.signal }),
        ]);
        if (!usageResponse.ok || !projectsResponse.ok) throw new Error("Could not load usage. Please try again.");
        const [usage, { projects }] = await Promise.all([usageResponse.json(), projectsResponse.json()]);
        setData({ usage, projects });
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      }
    }
    load();
    return () => controller.abort();
  }, [open]);

  const selected = data?.projects.find((project) => project.id === selectedId);
  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild><Button variant="ghost" className="w-full justify-start gap-2 text-sidebar-muted hover:bg-sidebar-active hover:text-sidebar-foreground"><BarChart3 />Usage</Button></SheetTrigger>
    <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
      <SheetHeader className="border-b px-6 py-5 pr-12 text-left">
        <SheetTitle className="flex items-center gap-2"><BarChart3 className="size-4 text-primary" />Usage</SheetTitle>
        <SheetDescription>Your current workspace and daily usage.</SheetDescription>
      </SheetHeader>
      {error ? <p role="alert" className="p-6 text-sm text-destructive">{error}</p> : !data ? <p role="status" className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Loading usage…</p> : <div className="space-y-8 p-6">
        <section className="space-y-5"><h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Workspace</h3>
          <UsageRow label="Folders" used={data.projects.length} limit={LIMITS.projects} />
          {selected ? <UsageRow label={`Documents in ${selected.name}`} used={selected.documents.length} limit={LIMITS.documentsPerProject} /> : <p className="text-sm text-muted-foreground">Select a folder to see its document usage.</p>}
          <p className="text-xs text-muted-foreground">Delete a folder or document to reuse its space.</p>
        </section>
        <section className="space-y-5"><div><h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Daily usage</h3><p className="mt-2 text-xs text-muted-foreground">Resets at 00:00 UTC.</p></div>
          {Object.entries(LABELS).map(([action, label]) => { const value = data.usage.actions[action]; return value ? <UsageRow key={action} label={label} used={value.used} limit={value.limit} /> : null; })}
        </section>
      </div>}
    </SheetContent>
  </Sheet>;
}
