'use client';
/**
 * FILE: src/components/ui/modal.tsx
 * PURPOSE: Accessible modal (portal, ESC to close, backdrop click, focus on open) + ConfirmDialog built on it.
 * TYPE: component
 * CALLED BY: components/approvals/ReviewActions, admin CRUD lists, components/ui/confirm usage sites
 * CALLS: react-dom → createPortal, components/ui/button
 * EXPORTS: Modal, ConfirmDialog
 * CONTROL FLOW: open=true → portal to body → keydown ESC → onClose()
 * SIZE: small
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-primary/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-t-xl bg-surface-container-lowest p-5 shadow-xl outline-none sm:rounded-xl"
        onMouseDown={(e) => e.stopPropagation()}
        data-testid="modal"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-headline-sm text-on-surface">{title}</h2>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose} data-testid="modal-close-btn"><Icon name="close" /></Button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog(p: { open: boolean; title: string; message: string; confirmLabel?: string; danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={p.open} onClose={p.onClose} title={p.title}>
      <p className="text-body-md text-on-surface-variant">{p.message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={p.onClose} data-testid="confirm-cancel-btn">Cancel</Button>
        <Button variant={p.danger ? 'danger' : 'primary'} loading={p.loading} onClick={p.onConfirm} data-testid="confirm-ok-btn">{p.confirmLabel ?? 'Confirm'}</Button>
      </div>
    </Modal>
  );
}
