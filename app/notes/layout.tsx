import { WorkspaceFrame } from "@/components/workspace/workspace-frame";
import type { ReactNode } from "react";

export default function NotesLayout({ children }: { children: ReactNode }) {
  return <WorkspaceFrame section="notes">{children}</WorkspaceFrame>;
}
