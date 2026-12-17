"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bold, Code, Italic, Link2, Paperclip, Underline, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AttachmentStrip } from "@/components/tasks/attachment-strip";
import { safeNoteLink, type Note } from "@/lib/note-content";
import { NotePreview } from "./note-preview";

const blocks = [
  { name: "Text", prefix: "" },
  { name: "Heading", prefix: "## " },
  { name: "Bulleted list", prefix: "- " },
  { name: "Checklist", prefix: "- [ ] " },
];
const formats = [
  { name: "Bold", mark: "**", Icon: Bold },
  { name: "Italic", mark: "*", Icon: Italic },
  { name: "Underline", mark: "++", Icon: Underline },
  { name: "Inline code", mark: "`", Icon: Code },
];

export function NoteEditor({ note }: { note: Note | null }) {
  const router = useRouter();
  const editor = useRef<HTMLTextAreaElement>(null);
  const savedBody = (note?.body ?? "").replace(/\r\n?/g, "\n");
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(savedBody);
  const [question, setQuestion] = useState(note?.is_question ?? false);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [slash, setSlash] = useState<{ start: number; end: number; query: string } | null>(null);
  const [activeBlock, setActiveBlock] = useState(0);
  const choices = blocks.filter(({ name }) => name.toLowerCase().includes(slash?.query ?? ""));
  const attachments = (note?.attachments ?? []).filter((attachment) => !removed.includes(attachment.id));
  const dirty = title !== (note?.title ?? "") || body !== savedBody ||
    question !== (note?.is_question ?? false) || !!files.length || !!removed.length;

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function guardWorkspaceLinks(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element &&
        event.target.closest(".sidebar a, .topbar a, .mobile-tabs a, .mobile-sheet a");
      if (link && (busy || !window.confirm("Leave without saving this note?"))) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guardWorkspaceLinks, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guardWorkspaceLinks, true);
    };
  }, [busy, dirty]);

  function replace(start: number, end: number, text: string, selectionStart = text.length, selectionEnd = text.length) {
    setBody(body.slice(0, start) + text + body.slice(end));
    setSlash(null);
    requestAnimationFrame(() => {
      editor.current?.focus();
      editor.current?.setSelectionRange(start + selectionStart, start + selectionEnd);
    });
  }

  function format(mark: string) {
    const input = editor.current;
    if (!input) return;
    const { selectionStart, selectionEnd } = input;
    const text = body.slice(selectionStart, selectionEnd);
    replace(selectionStart, selectionEnd, mark + text + mark, mark.length, mark.length + text.length);
  }

  function insertBlock(prefix: string) {
    if (slash) replace(slash.start, slash.end, prefix);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    if (note) form.set("id", note.id);
    form.set("title", title);
    form.set("body", body);
    form.set("is_question", String(question));
    files.forEach((file) => form.append("files", file));
    removed.forEach((id) => form.append("remove", id));
    try {
      const response = await fetch("/api/notes", { method: "POST", body: form });
      if (!response.ok) throw Error((await response.json()).error);
      router.replace("/notes");
    } catch (error) {
      setError((error as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="note-editor-screen">
      <div className="note-editor-bar">
        <Link href="/notes" className="note-back" onClick={(event) => {
          if (busy || (dirty && !window.confirm("Leave without saving this note?"))) event.preventDefault();
        }}>
          <ArrowLeft size={18} aria-hidden="true" /> Notes
        </Link>
        <div className="topbar-actions note-save-actions">
          {note && <span role="status">{busy ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>}
          <Button type="submit" form="note-editor" disabled={busy || !title.trim() || (!!note && !dirty)}>
            {busy ? "Saving…" : note ? "Save changes" : "Create note"}
          </Button>
        </div>
      </div>
      <div className="note-editor-content">
        <h1 className="sr-only">{note ? "Edit note" : "Create a note"}</h1>
        <form id="note-editor" onSubmit={save}>
          <fieldset disabled={busy} className="note-editor-fields">
            <input className="note-editor-title" aria-label="Note title" placeholder="Untitled note"
              required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
            <div className="note-kind" role="group" aria-label="Note type">
              <label><input type="radio" name="kind" checked={!question} onChange={() => setQuestion(false)} /> Note</label>
              <label><input type="radio" name="kind" checked={question} onChange={() => setQuestion(true)} /> Question</label>
            </div>
            <div className="note-editor-toolbar" role="group" aria-label="Formatting">
              {formats.map(({ name, mark, Icon }) => (
                <button key={name} type="button" title={name} aria-label={name} disabled={preview}
                  onMouseDown={(event) => event.preventDefault()} onClick={() => format(mark)}>
                  <Icon size={17} aria-hidden="true" />
                </button>
              ))}
              <button type="button" title="Insert link" aria-label="Insert link" disabled={preview}
                onMouseDown={(event) => event.preventDefault()} onClick={() => {
                  const input = editor.current;
                  if (!input) return;
                  const { selectionStart, selectionEnd } = input;
                  const url = window.prompt("Link address");
                  if (!url) return;
                  const href = safeNoteLink(url.trim());
                  if (!href) { setError("Enter a valid web or email address."); return; }
                  setError("");
                  replace(selectionStart, selectionEnd,
                    `[${body.slice(selectionStart, selectionEnd) || "Link"}](${href.replaceAll(")", "%29")})`);
                }}>
                <Link2 size={17} aria-hidden="true" />
              </button>
              <button type="button" className="note-preview-toggle" aria-pressed={preview}
                onClick={() => { setSlash(null); setPreview(!preview); }}>
                {preview ? "Back to writing" : "Preview"}
              </button>
            </div>
            <div className="note-writing-area">
              {preview ? <NotePreview body={body} onToggle={(line) => {
                const lines = body.split("\n");
                lines[line] = lines[line].replace(/^(- \[)([ xX])(\])/, (_, start, checked, end) =>
                  start + (checked === " " ? "x" : " ") + end);
                setBody(lines.join("\n"));
              }} /> : (
                <textarea ref={editor} className="note-document" aria-label="Note content"
                  placeholder="Start writing, or type / for blocks"
                  maxLength={50000} value={body}
                  onChange={(event) => {
                    const { value, selectionStart } = event.target;
                    setBody(value);
                    const start = value.lastIndexOf("\n", selectionStart - 1) + 1;
                    const command = /^\/([a-z ]*)$/i.exec(value.slice(start, selectionStart));
                    setSlash(command ? { start, end: selectionStart, query: command[1].toLowerCase() } : null);
                    setActiveBlock(0);
                  }}
                  onBlur={() => setSlash(null)}
                  onKeyDown={(event) => {
                    if (!slash || !choices.length) return;
                    if (event.key === "Escape") { event.preventDefault(); setSlash(null); }
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      const step = event.key === "ArrowDown" ? 1 : -1;
                      setActiveBlock((activeBlock + step + choices.length) % choices.length);
                    }
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      insertBlock(choices[activeBlock].prefix);
                    }
                  }} />
              )}
              {slash && choices.length > 0 && (
                <div className="note-block-menu" aria-label="Available blocks">
                  {choices.map(({ name, prefix }, index) => (
                    <button type="button" key={name} data-active={activeBlock === index} tabIndex={-1}
                      onPointerDown={(event) => event.preventDefault()} onClick={() => insertBlock(prefix)}>{name}</button>
                  ))}
                </div>
              )}
            </div>
            <section className="note-editor-attachments" aria-label="Attachments">
              <label className="note-attach-button"><Paperclip size={17} aria-hidden="true" /> Add attachments
                <input type="file" multiple className="sr-only" onChange={(event) => {
                  const next = [...files, ...Array.from(event.target.files ?? [])];
                  event.target.value = "";
                  if (next.length > 10 || next.some((file) => !file.size || file.size > 10 * 1024 * 1024) ||
                    next.reduce((size, file) => size + file.size, 0) > 25 * 1024 * 1024) {
                    setError("Choose up to 10 non-empty files, 10 MB each and 25 MB total.");
                    return;
                  }
                  setFiles(next);
                  setError("");
                }} />
              </label>
              {attachments.length > 0 && <AttachmentStrip attachments={attachments} />}
              {[...attachments, ...files].map((attachment, index) => (
                <div className="note-attachment-row" key={"id" in attachment ? attachment.id : index}>
                  <span>{attachment.name}</span>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${attachment.name}`}
                    onClick={() => {
                      if ("id" in attachment) setRemoved([...removed, attachment.id]);
                      else setFiles(files.filter((_, fileIndex) => fileIndex !== index - attachments.length));
                    }}>
                    <X size={16} aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </section>
          </fieldset>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
      </div>
    </div>
  );
}
