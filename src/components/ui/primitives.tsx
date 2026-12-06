import React from 'react';
import { AppIcon, type IconName } from './AppIcon';

// ---------------- BUTTON ----------------
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}) => {
  const variants: Record<string, string> = {
    primary: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:scale-[0.98] shadow-sm',
    secondary: 'bg-[#102A43] text-white hover:bg-[#173A5C] active:scale-[0.98] dark:bg-slate-700 dark:hover:bg-slate-600',
    gold: 'bg-[#D4AF62] text-[#102A43] font-semibold hover:bg-[#C59E50] active:scale-[0.98]',
    outline:
      'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] active:scale-[0.98]',
    ghost: 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.98]',
  };
  const sizes: Record<string, string> = {
    sm: 'h-9 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-12 px-5 text-base rounded-xl gap-2.5',
  };

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {loading ? <AppIcon name="RefreshCw" size="sm" className="animate-spin" /> : icon && <AppIcon name={icon} size="sm" />}
      {children}
      {iconRight && !loading && <AppIcon name={iconRight} size="sm" />}
    </button>
  );
};

// ---------------- ICON BUTTON ----------------
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  variant?: 'subtle' | 'ghost' | 'outline' | 'primary';
  size?: 'sm' | 'md';
  active?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  label,
  variant = 'subtle',
  size = 'md',
  active = false,
  className = '',
  ...rest
}) => {
  const sizeCls = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const varCls =
    variant === 'primary'
      ? 'bg-[#2563EB] text-white'
      : variant === 'outline'
        ? 'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
        : variant === 'ghost'
          ? 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-slate-200 dark:hover:bg-slate-700';

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${sizeCls} ${varCls} ${
        active ? 'ring-2 ring-[#2563EB]/40 text-[#2563EB]' : ''
      } ${className}`}
      {...rest}
    >
      <AppIcon name={icon} size={size === 'sm' ? 'sm' : 'md'} />
    </button>
  );
};

// ---------------- CARD ----------------
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  padded = true,
  interactive = false,
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-[var(--shadow-card)] ${
      padded ? 'p-4' : ''
    } ${interactive ? 'transition-all duration-150 hover:border-[var(--border-strong)] active:scale-[0.99] cursor-pointer' : ''} ${className}`}
    {...rest}
  >
    {children}
  </div>
);

// ---------------- BADGE ----------------
export interface BadgeProps {
  variant?: 'navy' | 'blue' | 'gold' | 'turquoise' | 'success' | 'warning' | 'danger' | 'neutral';
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'neutral', children, className = '' }) => {
  const styles: Record<string, string> = {
    navy: 'bg-[#102A43]/10 text-[#102A43] dark:bg-slate-700/60 dark:text-slate-100',
    blue: 'bg-[#2563EB]/12 text-[#2563EB] dark:bg-blue-500/20 dark:text-blue-300',
    gold: 'bg-[#D4AF62]/20 text-[#8B6B1E] dark:text-[#E7C67A]',
    turquoise: 'bg-[#37BFC0]/15 text-[#147D7E] dark:text-[#5EEAD4]',
    success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    danger: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium ${styles[variant]} ${className}`}>
      {children}
    </span>
  );
};

// ---------------- INPUT & SEARCH INPUT ----------------
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, className = '', id, ...rest }) => {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full h-10 px-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 ${className}`}
        {...rest}
      />
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </div>
  );
};

export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  onClear,
  placeholder,
  className = '',
  ...rest
}) => (
  <div className={`relative flex items-center ${className}`}>
    <AppIcon name="Search" size="sm" className="absolute left-3.5 text-[var(--text-muted)] pointer-events-none" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full h-11 pl-10 pr-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
      {...rest}
    />
    {value && (
      <button
        type="button"
        onClick={() => {
          onChange('');
          onClear?.();
        }}
        aria-label="Clear search"
        className="absolute right-2.5 p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <AppIcon name="X" size="sm" />
      </button>
    )}
  </div>
);

// ---------------- SELECT, CHECKBOX, SWITCH ----------------
export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: Array<{ value: string; label: string }>;
}

export const Select: React.FC<SelectProps> = ({ label, options, className = '', id, ...rest }) => {
  const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#2563EB] ${className}`}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export const Checkbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
        checked
          ? 'bg-[#2563EB] border-[#2563EB] text-white'
          : 'bg-[var(--bg-surface)] border-[var(--border-strong)]'
      }`}
    >
      {checked && <AppIcon name="Check" size="xs" strokeWidth={2.5} />}
    </button>
    <span className="text-sm text-[var(--text-primary)]">{label}</span>
  </label>
);

export const Switch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label || 'Toggle'}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
      checked ? 'bg-[#2563EB]' : 'bg-slate-300 dark:bg-slate-600'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

// ---------------- PROGRESS BAR & SKELETON ----------------
export const ProgressBar: React.FC<{ value: number; max?: number; color?: 'blue' | 'gold' | 'turquoise' }> = ({
  value,
  max = 100,
  color = 'blue',
}) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  const fill = color === 'gold' ? 'bg-[#D4AF62]' : color === 'turquoise' ? 'bg-[#37BFC0]' : 'bg-[#2563EB]';
  return (
    <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-300 ${fill}`} style={{ width: `${pct}%` }} />
    </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-5 w-full' }) => (
  <div className={`animate-pulse rounded-xl bg-[var(--bg-subtle)] ${className}`} />
);
