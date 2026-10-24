/**
 * FILE: src/components/ui/button.tsx
 * PURPOSE: Button primitive with CVA variants (primary/secondary/outline/ghost/danger/bare) and sizes (sm/md/lg/icon).
 * TYPE: component
 * CALLED BY: nearly every page/component
 * CALLS: class-variance-authority, lib/utils → cn
 * EXPORTS: Button, buttonVariants
 * CONTROL FLOW: render <button> with merged classes; `loading` disables + shows spinner
 * SIZE: small
 */
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 font-medium transition-[background-color,color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98] rounded-xl',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary hover:bg-primary-container',
        secondary: 'bg-secondary text-on-secondary hover:bg-on-secondary-fixed-variant',
        outline: 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low',
        ghost: 'text-on-surface hover:bg-surface-container',
        danger: 'bg-error text-on-error hover:bg-on-error-container',
        bare: 'p-0 text-secondary hover:underline',
      },
      size: { sm: 'h-8 px-3 text-label-sm', md: 'h-10 px-4 text-label-md', lg: 'h-12 px-6 text-body-lg', icon: 'h-10 w-10' },
    },
    compoundVariants: [{ variant: 'bare', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, Props>(({ className, variant, size, loading, disabled, children, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
    {loading && <span className="h-4 w-4 animate-spin rounded-[9999px] border-2 border-current border-t-transparent" aria-hidden />}
    {children}
  </button>
));
Button.displayName = 'Button';
