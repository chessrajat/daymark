import { NoteEditor } from "@/components/notes/note-editor";
import { authenticated } from "@/lib/auth";
import { readNotes } from "@/lib/notes";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await authenticated())) redirect("/login");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [note] = await readNotes(id);
  if (!note) notFound();
  return <NoteEditor key={note.id} note={note} />;
}
