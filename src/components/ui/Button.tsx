import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:bg-rose-500 disabled:bg-rose-900 disabled:text-rose-300',
  secondary:
    'border border-line bg-panel text-slate-200 hover:bg-slate-800 disabled:text-slate-500',
  ghost: 'text-slate-300 hover:bg-panel hover:text-white disabled:text-slate-600',
  danger: 'text-rose-400 hover:bg-rose-950/60 hover:text-rose-300',
};
const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm', // 36px: still comfortable to tap
  md: 'h-11 px-4 text-sm', // 44px: Apple's minimum touch target
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
}
