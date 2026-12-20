"use client";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
export const Dialog = D.Root;
export const DialogTitle = D.Title;
export const DialogDescription = D.Description;

// The software keyboard can shrink the visual viewport without resizing fixed elements.
export function trackDialogViewport(node: HTMLDivElement | null) {
  const viewport = window.visualViewport;
  if (!node || !viewport) return;
  function sync() {
    if (!node || !viewport) return;
    const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    node.style.setProperty("--sheet-bottom", bottom + "px");
    node.style.setProperty("--sheet-height", viewport.height + "px");
    const field = document.activeElement;
    if (field instanceof HTMLElement && node.contains(field) && field !== node) {
      const bounds = field.getBoundingClientRect();
      if (bounds.bottom > viewport.offsetTop + viewport.height || bounds.top < viewport.offsetTop)
        field.scrollIntoView({ block: "nearest" });
    }
  }
  sync();
  viewport.addEventListener("resize", sync);
  viewport.addEventListener("scroll", sync);
  return () => {
    viewport.removeEventListener("resize", sync);
    viewport.removeEventListener("scroll", sync);
  };
}

export function DialogContent({ children }: { children: React.ReactNode }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-40 bg-stone-950/35 backdrop-blur-sm" />
      <D.Content ref={trackDialogViewport} className="app-dialog-content bg-white shadow-2xl"
        onOpenAutoFocus={(event) => {
          if (!window.matchMedia("(max-width: 760px)").matches) return;
          event.preventDefault();
          (event.target as HTMLElement).focus({ preventScroll: true });
        }}>
        {children}
        <D.Close
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded p-1 text-stone-400 hover:bg-stone-100"
        >
          <X size={18} />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}
