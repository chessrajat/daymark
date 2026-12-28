"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  ChevronRight, Download, Ellipsis, FileBarChart, Folder, House,
  CalendarCheck, ListTodo, NotebookText, Plus, Settings, Sun, Users, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type PointerEvent } from "react";
import { trackDialogViewport } from "@/components/ui/dialog";
import { LogoutButton } from "@/components/logout-button";
import { CreateModal } from "@/components/workspace/create-modal";
import { ReorderableList, ReorderableRow } from "@/components/workspace/reorderable-row";
import { useWorkspace } from "@/lib/store";
import { localDay } from "@/lib/types";
import { useInstall } from "./install-provider";

const masterTabs = [
  { label: "Home", href: "/", Icon: House },
  { label: "My Day", href: "/my-day", Icon: Sun },
  { label: "Habits", href: "/habits", Icon: CalendarCheck },
  { label: "Notes", href: "/notes", Icon: NotebookText },
];
const moreLinks = [
  { label: "People & teams", href: "/teams", Icon: Users },
  { label: "Reports", href: "/reports", Icon: FileBarChart },
  { label: "Settings", href: "/settings", Icon: Settings },
];
const belongsTo = (path: string, href: string) => path === href || (href !== "/" && path.startsWith(href + "/"));

function SheetGrip({ children, dismiss }: { children: React.ReactNode; dismiss: () => void }) {
  const drag = useRef<{ id: number; y: number; time: number } | null>(null);
  function finish(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || event.pointerId !== start.id) return;
    drag.current = null;
    const sheet = event.currentTarget.parentElement!;
    const distance = event.clientY - start.y;
    const speed = distance / Math.max(1, event.timeStamp - start.time);
    delete sheet.dataset.dragging;
    if (event.type === "pointerup" &&
      (distance >= Math.min(110, sheet.offsetHeight * .32) || (distance > 32 && speed > .65))) {
      dismiss();
    } else {
      sheet.style.removeProperty("--drag-y");
    }
  }
  return <div className="sheet-grip"
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest("button")) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { id: event.pointerId, y: event.clientY, time: event.timeStamp };
      event.currentTarget.parentElement!.dataset.dragging = "true";
    }}
    onPointerMove={event => {
      const start = drag.current;
      if (event.pointerId !== start?.id) return;
      event.currentTarget.parentElement!.style.setProperty("--drag-y", Math.max(0, event.clientY - start.y) + "px");
    }}
    onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
    {children}
  </div>;
}

export function MobileNavigation() {
  const path = usePathname() ?? "";
  const member = belongsTo(path, "/my-tasks");
  const workspacePage = path === "/" || ["/my-day", "/habits", "/projects", "/notes", "/teams", "/reports", "/settings", "/tasks"].some((route) => belongsTo(path, route));
  const projects = useWorkspace((state) => state.data.projects);
  const loading = useWorkspace((state) => state.loading);
  const error = useWorkspace((state) => state.error);
  const refresh = useWorkspace((state) => state.refresh);
  const { installed, install } = useInstall();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [panel, setPanel] = useState<{ kind: "projects" | "more"; path: string; closing?: boolean } | null>(null);
  const [installHelp, setInstallHelp] = useState(false);
  const [creating, setCreating] = useState(false);
  const openPanel = panel?.path === path && !panel.closing ? panel.kind : null;
  const dismiss = () => setPanel(current => current && { ...current, closing: true });
  if (!workspacePage && !member) return null;

  function open(kind: "projects" | "more", button: HTMLButtonElement) {
    trigger.current = button;
    setInstallHelp(false);
    setPanel({ kind, path });
    if (kind === "projects" && (loading || error)) void refresh();
  }

  function tab({ label, href, Icon }: (typeof masterTabs)[number]) {
    const active = belongsTo(path, href);
    return <Link key={href} href={href} className="mobile-tab" aria-current={active ? "page" : undefined}>
      <Icon size={22} aria-hidden="true" />
      <span>{label}</span>
    </Link>;
  }

  return (
    <>
      <nav className="mobile-tabs" aria-label="Mobile navigation" data-member={member}>
        {member ? (
          <Link href="/my-tasks" className="mobile-tab" aria-current="page">
            <ListTodo size={22} aria-hidden="true" /><span>My Tasks</span>
          </Link>
        ) : (
          <>
            {masterTabs.slice(0, 2).map(tab)}
            <button type="button" className="mobile-tab" aria-haspopup="dialog"
              aria-expanded={openPanel === "projects"} data-active={belongsTo(path, "/projects")}
              onClick={(event) => open("projects", event.currentTarget)}>
              <Folder size={22} aria-hidden="true" /><span>Projects</span>
            </button>
            {masterTabs.slice(2).map(tab)}
          </>
        )}
        <button type="button" className="mobile-tab" aria-haspopup="dialog"
          aria-expanded={openPanel === "more"} data-active={moreLinks.some(({ href }) => belongsTo(path, href))}
          onClick={(event) => open("more", event.currentTarget)}>
          <Ellipsis size={23} aria-hidden="true" /><span>{member ? "Account" : "More"}</span>
        </button>
      </nav>
      <Dialog.Root open={!!openPanel} onOpenChange={(value) => { if (!value) dismiss(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="mobile-sheet-overlay" />
          <Dialog.Content ref={trackDialogViewport} className="mobile-sheet" onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!creating) trigger.current?.focus({ preventScroll: true });
          }}>
            <SheetGrip dismiss={dismiss}>
            <div className="mobile-sheet-heading">
              <Dialog.Title>{panel?.kind === "projects" ? "Projects" : member ? "Account" : "More"}</Dialog.Title>
              <Dialog.Description className="sr-only">Workspace navigation and actions</Dialog.Description>
              <Dialog.Close aria-label="Close menu"><X size={21} aria-hidden="true" /></Dialog.Close>
            </div>
            </SheetGrip>
            {panel?.kind === "projects" ? (
              <div className="mobile-sheet-list">
                <button type="button" className="sheet-add" onClick={() => { dismiss(); setCreating(true); }}>
                  <Plus size={19} aria-hidden="true" /> <span>New project</span>
                </button>
                {loading && <p role="status">Loading projects…</p>}
                {error && <button type="button" onClick={() => void refresh()}><span>Retry loading projects</span></button>}
                {!loading && !error && !projects.length && <p>No projects yet.</p>}
                <ReorderableList kind="project">
                  {projects.map((project, index) => (
                    <ReorderableRow key={project.id} id={project.id} name={project.name}
                      first={index === 0} last={index === projects.length - 1}>
                      <Link href={`/projects/${project.id}`} onNavigate={dismiss}
                        aria-current={belongsTo(path, `/projects/${project.id}`) ? "page" : undefined}>
                        <Folder size={19} aria-hidden="true" /><span>{project.name}</span><ChevronRight size={17} aria-hidden="true" />
                      </Link>
                    </ReorderableRow>
                  ))}
                </ReorderableList>
              </div>
            ) : (
              <div className="mobile-sheet-list">
                {!member && moreLinks.map(({ label, href, Icon }) => (
                  <Link key={href} href={href} onNavigate={dismiss}>
                    <Icon size={19} aria-hidden="true" /><span>{label}</span><ChevronRight size={17} aria-hidden="true" />
                  </Link>
                ))}
                {!installed && (
                  <button type="button" onClick={async () => {
                    if (!install) { setInstallHelp(!installHelp); return; }
                    try { await install(); } catch { setInstallHelp(true); }
                  }}>
                    <Download size={19} aria-hidden="true" /><span>Install Daymark</span>
                  </button>
                )}
                {installHelp && <p role="status">On iPhone or iPad, use Safari’s Share menu and choose Add to Home Screen. On Android, open your browser menu and choose Install app or Add to Home screen.</p>}
                <LogoutButton />
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {!member && creating && <CreateModal kind="project" close={() => setCreating(false)} day={localDay()} />}
    </>
  );
}
