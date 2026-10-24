'use client';
/**
 * FILE: src/hooks/useToast.tsx
 * PURPOSE: Toast context + <ToastProvider> viewport (success/error/info, auto-dismiss 4 s).
 * TYPE: hook
 * CALLED BY: app/layout.tsx (provider), every client form/action component (useToast)
 * CALLS: components/ui/icon
 * EXPORTS: ToastProvider, useToast(): {toast(message, tone)}
 * CONTROL FLOW: toast() pushes item → rendered bottom-right (aria-live) → timeout removes
 * SIZE: small
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

type Tone = 'success' | 'error' | 'info';
type Toast = { id: number; message: string; tone: Tone };
const Ctx = createContext<{ toast: (message: string, tone?: Tone) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const toast = useCallback((message: string, tone: Tone = 'info') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-3), { id, message, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4000);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 md:bottom-6">
        {items.map((t) => (
          <div key={t.id} data-testid={`toast-${t.tone}`} className={cn('pointer-events-auto flex items-start gap-2 rounded-xl px-4 py-3 text-body-md shadow-lg animate-[fadein_.2s_ease-out]',
            t.tone === 'error' ? 'bg-error text-on-error' : t.tone === 'success' ? 'bg-secondary text-on-secondary' : 'bg-inverse-surface text-inverse-on-surface')}>
            <Icon name={t.tone === 'error' ? 'error' : t.tone === 'success' ? 'check_circle' : 'info'} className="text-[20px]" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
