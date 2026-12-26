"use client";

import type { ReactNode } from "react";
import { useAction } from "@/lib/use-action";
import { Button } from "./button";
import { Modal } from "./modal";

export type ConfirmationProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  success: string;
  /** Oynada forma bo'lsa: xatolarini ko'rsatadi va to'g'ri to'ldirilganini aytadi */
  isValid?: () => boolean;
  onConfirm: () => Promise<unknown>;
  children?: ReactNode;
};

/** Amalni bajaradi, natijani toast bilan bildiradi va faqat muvaffaqiyatda yopiladi. */
export function ConfirmationDialog({ open, onClose, title, description, confirmLabel, danger, success, isValid, onConfirm, children }: ConfirmationProps) {
  const { run, pending } = useAction();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Bekor qilish</Button>
          <Button
            variant={danger ? "danger" : "primary"}
            loading={pending}
            onClick={async () => {
              if (isValid && !isValid()) return;
              if (await run(onConfirm, success)) onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-muted">
        {description && <p>{description}</p>}
        {children}
      </div>
    </Modal>
  );
}
