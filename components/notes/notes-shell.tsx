"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CreateModal } from "@/components/workspace/create-modal";
import { WorkspaceSidebar } from "@/components/workspace/sidebar";
import { WorkspaceTopbar } from "@/components/workspace/topbar";
import { myDayState } from "@/lib/my-day";
import { useWorkspace } from "@/lib/store";
import { localDay } from "@/lib/types";

export function NotesShell({ children }: { children: ReactNode }) {
  const workspace = useWorkspace((state) => state);
  const refreshWorkspace = workspace.refresh;
  const [modal, setModal] = useState<string | null>(null);
  const [day, setDay] = useState("");

  useEffect(() => {
    setDay(localDay());
    void refreshWorkspace();
  }, [refreshWorkspace]);

  return (
    <div className="shell">
      <WorkspaceSidebar
        s={workspace}
        section="notes"
        today={workspace.data.tasks.filter((task) => myDayState(task, day))}
        setModal={setModal}
      />
      <main className="notes-screen">
        <WorkspaceTopbar section="notes" />
        {children}
      </main>
      <CreateModal kind={modal} close={() => setModal(null)} day={day} />
    </div>
  );
}
