import { NoteEditor } from "@/components/notes/note-editor";
import { authenticated } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function NewNotePage() {
  if (!(await authenticated())) redirect("/login");
  return <NoteEditor note={null} />;
}
