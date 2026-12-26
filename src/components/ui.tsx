"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "gold";
  size?: "sm" | "md" | "lg";
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: "bg-forest-800 text-white hover:bg-forest-900 shadow-sm",
    secondary: "bg-white text-forest-900 border border-cream-200 hover:bg-forest-50",
    ghost: "text-ink-700 hover:bg-cream-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
    gold: "bg-gold-500 text-forest-950 hover:bg-gold-600 font-semibold",
  };
  const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2 text-sm", lg: "px-5 py-2.5 text-sm" };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-2xl border border-cream-200 bg-white shadow-[0_2px_10px_rgba(15,61,46,0.04)]", className)}>
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = "forest",
  className,
}: {
  children: ReactNode;
  tone?: "forest" | "gold" | "red" | "slate" | "blue";
  className?: string;
}) {
  const tones = {
    forest: "bg-forest-100 text-forest-800 border-forest-100",
    gold: "bg-gold-100 text-gold-600 border-gold-100",
    red: "bg-red-50 text-red-700 border-red-100",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    blue: "bg-blue-50 text-blue-700 border-blue-100",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
  group,
}: {
  group?: boolean;
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  // A <label> forwards clicks to its first control, so groups of buttons use a <div>.
  const Wrapper = group ? "div" : "label";
  return (
    <Wrapper className={cn("block space-y-1.5", className)}>
      <span className="block text-xs font-semibold uppercase tracking-wider text-ink-700">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] text-ink-500">{hint}</span> : null}
    </Wrapper>
  );
}

const inputClass =
  "w-full rounded-lg border border-cream-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-500/60 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-100";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, props.className)} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputClass, props.className)} />;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-forest-950/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        className={cn(
          "relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-cream-200 bg-white shadow-2xl",
          width
        )}
        role="dialog"
        aria-modal="true"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-cream-100 bg-white/95 px-6 py-4 backdrop-blur">
          <div>
            <h2 className="font-display text-xl font-semibold text-forest-950">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-ink-500">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-500 hover:bg-cream-100 hover:text-ink-900 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

type Toast = { id: number; type: "success" | "error" | "info"; message: string };
const ToastContext = createContext<{
  push: (message: string, type?: Toast["type"]) => void;
}>({ push: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, type: Toast["type"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg",
              t.type === "success" && "border-forest-100 bg-white text-forest-900",
              t.type === "error" && "border-red-100 bg-white text-red-700",
              t.type === "info" && "border-gold-100 bg-white text-ink-900"
            )}
          >
            {t.type === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> : null}
            {t.type === "error" ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" /> : null}
            {t.type === "info" ? <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" /> : null}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cream-200 bg-white/60 px-6 py-14 text-center">
      {icon ? <div className="mb-3 text-forest-700">{icon}</div> : null}
      <h3 className="font-display text-lg font-semibold text-forest-950">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-500">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "forest",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: "forest" | "gold" | "blue" | "red";
}) {
  const iconTones = {
    forest: "bg-forest-100 text-forest-700",
    gold: "bg-gold-100 text-gold-600",
    blue: "bg-blue-50 text-blue-700",
    red: "bg-red-50 text-red-700",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{label}</p>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-forest-950">{value}</p>
          {hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
        </div>
        {icon ? <div className={cn("rounded-xl p-2.5", iconTones[tone])}>{icon}</div> : null}
      </div>
    </Card>
  );
}
