"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./button";
import { DialogContent, DialogTitle } from "./dialog";

export function FilterPanel({ children, count, reset, disabled, title = "Filters" }: {
  children: ReactNode;
  count: number;
  reset: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button variant="outline" className="filter-trigger" disabled={disabled} data-filtered={count > 0}>
          <SlidersHorizontal size={16} /> {title}
          {count > 0 && <span>{count}</span>}
        </Button>
      </Dialog.Trigger>
      <DialogContent>
        <DialogTitle className="text-xl font-semibold">{title}</DialogTitle>
        <Dialog.Description className="sr-only">Changes apply immediately.</Dialog.Description>
        <div className="filter-body">{children}</div>
        <div className="filter-footer">
          <Button variant="ghost" onClick={reset}>Reset filters</Button>
          <Dialog.Close asChild><Button>Done</Button></Dialog.Close>
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}
