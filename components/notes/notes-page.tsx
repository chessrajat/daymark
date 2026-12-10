"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownUp, CircleHelp, Files, FileText, MoreHorizontal, Notebook, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { AttachmentStrip } from "@/components/tasks/attachment-strip";
import type { Note } from "@/lib/note-content";
import { NotePreview } from "./note-preview";
export function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [questions, setQuestions] = useState(false);
  const [sort, setSort] = useState("recent");
  const [viewing, setViewing] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  async function reload() {
    const r = await fetch("/api/notes");
    const data = await r.json();
    if (!r.ok) throw Error(data.error);
    setNotes(data);
    setLoading(false);
  }
  useEffect(() => {
    reload().catch((e) => {
      setError(e.message);
      setLoading(false);
    });
    function closeNoteOptions(event: PointerEvent) {
      const options = document.querySelector<HTMLDetailsElement>(".note-options[open]");
      if (options && !options.contains(event.target as Node)) options.open = false;
    }
    document.addEventListener("pointerdown", closeNoteOptions);
    return () => document.removeEventListener("pointerdown", closeNoteOptions);
  }, []);
  const visible = notes.filter(
    (n) =>
      (!questions || n.is_question) &&
      (n.title + " " + n.body).toLowerCase().includes(query.toLowerCase()),
  ).sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title);
    const difference = Date.parse(b.updated_at) - Date.parse(a.updated_at);
    return sort === "oldest" ? -difference : difference;
  });
  return (
    <>
      <div className="notes-content">
        <div className="notes-heading">
          <span className="notes-icon notes-heading-icon"><Notebook aria-hidden="true" /></span>
          <div className="notes-heading-copy">
            <h1>Notes & questions</h1>
            <p className="subtitle">
              Keep ideas, references, and open questions together.
            </p>
          </div>
          <Button className="notes-new" asChild><Link href="/notes/new"><Plus size={21} aria-hidden="true" /> New note</Link></Button>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
            <Button
              variant="outline"
              onClick={() =>
                reload()
                  .then(() => setError(""))
                  .catch((e) => setError(e.message))
              }
            >
              Retry
            </Button>
          </p>
        )}
        <div className="notes-toolbar">
          <label className="notes-search">
            <Search size={22} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search notes"
              placeholder="Search notes…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="notes-filters" role="group" aria-label="Filter notes">
            <button type="button" aria-pressed={!questions} onClick={() => setQuestions(false)}>
              <Files size={20} aria-hidden="true" /> All notes
            </button>
            <button type="button" aria-pressed={questions} onClick={() => setQuestions(true)}>
              <CircleHelp size={20} aria-hidden="true" /> Questions
            </button>
          </div>
          <label className="notes-sort">
            <ArrowDownUp size={21} aria-hidden="true" />
            <select aria-label="Sort notes" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="recent">Last edited</option>
              <option value="oldest">Oldest edited</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>
        {loading ? (
          <p>Loading notes…</p>
        ) : !visible.length ? (
          <div className="empty">
            {notes.length ? "No matching notes." : "Create your first note."}
          </div>
        ) : (
          <div className="notes-list">
            {visible.map((n) => (
              <article className="note-card" key={n.id}>
                <button type="button" className="note-open" onClick={() => setViewing(n)} aria-haspopup="dialog">
                  <span className="notes-icon">
                    {n.is_question ? <CircleHelp aria-hidden="true" /> : <FileText aria-hidden="true" />}
                  </span>
                  <span className="note-summary">
                    <strong>{n.title}</strong>
                    <span className="note-excerpt">{n.body.trim() || "No content yet"}</span>
                  </span>
                </button>
                <time className="note-edited" dateTime={n.updated_at}>
                  {new Date(n.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </time>
                <details className="project-options note-options" name="note-options"
                  onBlur={(e) => {
                    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.currentTarget.open = false;
                      e.currentTarget.querySelector("summary")?.focus();
                    }
                  }}>
                  <summary aria-label={`Options for ${n.title}`}><MoreHorizontal size={23} aria-hidden="true" /></summary>
                  <div className="project-options-panel">
                      <Button size="sm" variant="ghost" className="module-option" asChild>
                        <Link href={`/notes/${n.id}`}><Pencil size={15} aria-hidden="true" /> Edit note</Link>
                    </Button>
                    <Button size="sm" variant="ghost" className="project-delete-option" onClick={(event) => {
                      event.currentTarget.closest("details")?.removeAttribute("open");
                      setDeleting(n);
                    }}>
                      <Trash2 size={15} aria-hidden="true" /> Delete note
                    </Button>
                  </div>
                </details>
              </article>
            ))}
          </div>
        )}
      </div>
      {viewing && (
        <Dialog open onOpenChange={(open) => { if (!open) setViewing(null); }}>
          <DialogContent>
            <DialogTitle className="text-xl font-semibold break-words">{viewing.title}</DialogTitle>
            <DialogDescription className="sr-only">Note and attachments</DialogDescription>
            <div className="my-4"><NotePreview body={viewing.body} /></div>
            {viewing.attachments.length > 0 && <AttachmentStrip attachments={viewing.attachments} />}
            <Button variant="outline" asChild><Link href={`/notes/${viewing.id}`}>Edit note</Link></Button>
          </DialogContent>
        </Dialog>
      )}
      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Delete {deleting?.title}?</DialogTitle>
          <DialogDescription className="my-4">
            This permanently deletes the note and its attachments.
          </DialogDescription>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setDeleting(null)}
          >
            Cancel
          </Button>
          <Button
            className="ml-3 bg-red-700"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await fetch("/api/notes?id=" + deleting!.id, {
                  method: "DELETE",
                });
                if (!r.ok) throw Error((await r.json()).error);
                setDeleting(null);
                await reload();
              } catch (e) {
                setError((e as Error).message);
                setDeleting(null);
              } finally {
                setBusy(false);
              }
            }}
          >
            Delete note
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
