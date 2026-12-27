"use client";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { trackDialogViewport } from "@/components/ui/dialog";

export function TaskHeader({ title = "Task details", children }: {
  title?: string;
  children?: React.ReactNode;
}) {
  return <header className="task-header">
    <D.Title>{title}</D.Title>
    {children}
    <D.Close aria-label={title === "Task details" ? "Close task" : "Back to task"}>
      <X size={20} />
    </D.Close>
  </header>;
}

export function TaskSheet({ children, close, title, customHeader = false }: {
  children: React.ReactNode;
  close: () => void;
  title?: string;
  customHeader?: boolean;
}) {
  return <D.Root open onOpenChange={open => { if (!open) close(); }}>
    <D.Portal>
      <D.Overlay className="workspace-shade" />
      <D.Content className={title ? "task-drawer task-editor" : "task-drawer"}
        ref={trackDialogViewport} aria-describedby={undefined}>
        {!customHeader && <TaskHeader title={title} />}
        {children}
      </D.Content>
    </D.Portal>
  </D.Root>;
}
