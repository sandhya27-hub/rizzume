import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'lime' | 'cobalt' | 'secondary' | 'ghost';
export type ButtonSize = 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-tomato text-paper-surface border-[3px] border-ink shadow-[4px_4px_0px_#141414] hover:shadow-[6px_6px_0px_#141414] hover:-translate-x-[2px] hover:-translate-y-[2px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#141414]',
  lime:
    'bg-lime text-ink border-[3px] border-ink shadow-[4px_4px_0px_#141414] hover:shadow-[6px_6px_0px_#141414] hover:-translate-x-[2px] hover:-translate-y-[2px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#141414]',
  cobalt:
    'bg-cobalt text-paper-surface border-[3px] border-ink shadow-[4px_4px_0px_#141414] hover:shadow-[6px_6px_0px_#141414] hover:-translate-x-[2px] hover:-translate-y-[2px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#141414]',
  secondary:
    'bg-paper-surface text-ink border-[3px] border-ink shadow-[4px_4px_0px_#141414] hover:bg-paper-deep hover:shadow-[5px_5px_0px_#141414] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#141414]',
  ghost:
    'bg-transparent text-ink border-2 border-transparent underline decoration-2 underline-offset-4 hover:bg-paper-deep',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-[44px] px-5 py-2.5 text-sm font-bold',
  lg: 'min-h-[52px] px-6 py-3 text-base font-bold',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  icon,
  iconPosition = 'right',
  disabled = false,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const disabledClasses = disabled
    ? 'cursor-not-allowed opacity-55 shadow-none hover:translate-x-0 hover:translate-y-0 hover:shadow-none active:translate-x-0 active:translate-y-0'
    : 'cursor-pointer';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-none font-body tracking-tight transition-[transform,opacity] duration-150 ease-out focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : 'shrink-0'} ${disabledClasses} ${className}`}
      {...props}
    >
      {icon && iconPosition === 'left' ? <span aria-hidden="true" className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
      {icon && iconPosition === 'right' ? <span aria-hidden="true" className="shrink-0">{icon}</span> : null}
    </button>
  );
}
