/**
 * FILE: src/components/ui/input.tsx
 * PURPOSE: Form field primitives — Label, Input, Textarea, Select, FieldError, Field wrapper.
 * TYPE: component
 * CALLED BY: all forms (react-hook-form register())
 * CALLS: lib/utils → cn
 * EXPORTS: Input, Textarea, Select, Field
 * CONTROL FLOW: forwardRef so react-hook-form can register inputs
 * SIZE: small
 */
import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const base =
  'w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-md text-on-surface placeholder:text-outline focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 disabled:opacity-60';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(base, 'h-10', className)} {...p} />
));
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(base, 'min-h-[96px] py-2', className)} {...p} />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(base, 'h-10 pr-8', className)} {...p} />
));
Select.displayName = 'Select';

export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-label-md text-on-surface">{label}</label>
      {children}
      {hint && !error && <p className="text-body-sm text-on-surface-variant">{hint}</p>}
      {error && <p role="alert" className="text-body-sm text-error">{error}</p>}
    </div>
  );
}
