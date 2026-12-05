import { useState } from "react";
import { Code2, FileOutput, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDelete } from "./ConfirmDelete";

export function ProjectHeader({ project, busy, onRename, onExport, onEmbed, onDelete }) {
  const count = project?.documents.length ?? 0;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");

  async function save(event) {
    event.preventDefault();
    if (name.trim() === project.name) return setEditing(false);
    if (await onRename(name)) setEditing(false);
  }

  return (
    <header data-robot-hide data-robot-spot="header" className="flex items-center justify-between gap-5 border-b bg-card px-5 py-5 sm:px-9 sm:py-6">
      <div className="min-w-0">
        <p className="mb-1.5 text-[10px] font-bold tracking-widest text-primary">WORKSPACE</p>
        {editing && project ? (
          <form onSubmit={save} className="flex flex-wrap items-center gap-2">
            <Input autoFocus aria-label="Project name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setEditing(false); }} className="w-48 max-w-full sm:w-64" />
            <Button type="submit" size="sm" disabled={!!busy || !name.trim()}>{busy === "project-rename" ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Cancel editing project name" onClick={() => setEditing(false)} disabled={!!busy}><X /></Button>
          </form>
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="break-words text-xl font-bold sm:text-2xl">{project?.name || "Projects"}</h1>
            {project && <Button type="button" variant="ghost" size="icon" aria-label="Edit project name" title="Edit project name" disabled={!!busy} onClick={() => { setName(project.name); setEditing(true); }}><Pencil /></Button>}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {project ? `${count} document${count === 1 ? "" : "s"}` : "Select a project"}
        </span>
        {project && (
          <Button variant="outline" size="sm" onClick={onExport} disabled={!count}>
            <FileOutput />
            Export data
          </Button>
        )}
        {project && (
          <Button variant="outline" size="sm" onClick={onEmbed} title="Add this project's chat to your website">
            <Code2 />
            Embed
          </Button>
        )}
        {project && (
          <ConfirmDelete
            label="Remove project"
            title={`Delete "${project.name}"?`}
            description="This removes the project, all its documents and their indexed content. This can't be undone."
            disabled={!!busy}
            loading={busy === "project-delete"}
            onConfirm={onDelete}
          />
        )}
      </div>
    </header>
  );
}
