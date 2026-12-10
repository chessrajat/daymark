import { NotesShell } from "@/components/notes/notes-shell";
import type { ReactNode } from "react";

export default function NotesLayout({ children }: { children: ReactNode }) {
  return <NotesShell>{children}</NotesShell>;
}
