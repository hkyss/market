"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { X } from "lucide-react";
import { cn } from "./cn";

export interface Toast {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly href?: string;
  readonly tone?: "neutral" | "positive" | "caution";
}

interface ToastApi {
  show(toast: Omit<Toast, "id">): void;
}

const ToastContext = createContext<ToastApi | undefined>(undefined);

const DISMISS_AFTER_MS = 8_000;
const MAX_VISIBLE = 4;

const TONE_CLASS: Record<NonNullable<Toast["tone"]>, string> = {
  neutral: "border-[var(--line)]",
  positive: "border-[var(--positive)]",
  caution: "border-[var(--caution)]"
};

/**
 * A polite live region: news arrives here on its own, so it is announced once
 * and never steals focus from whatever the operator is doing.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((toast: Omit<Toast, "id">) => {
    nextId.current += 1;
    const id = `toast-${nextId.current}`;
    setToasts((current) => [...current.slice(-(MAX_VISIBLE - 1)), { ...toast, id }]);
  }, []);

  const api = useMemo<ToastApi>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), DISMISS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const body = (
    <>
      <p className="text-sm font-medium">{toast.title}</p>
      {toast.description ? (
        <p className="mt-0.5 text-2xs text-[var(--content-muted)]">{toast.description}</p>
      ) : null}
    </>
  );

  return (
    <div
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-md border bg-[var(--surface)] px-3 py-2.5 shadow-lg",
        TONE_CLASS[toast.tone ?? "neutral"]
      )}
    >
      <div className="min-w-0 flex-1">
        {toast.href ? (
          <a href={toast.href} className="block hover:underline">
            {body}
          </a>
        ) : (
          body
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss"
        className="rounded p-0.5 text-[var(--content-subtle)] hover:text-[var(--content)]"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

/** Undefined outside a provider, so a component can be used on a page without one. */
export function useToast(): ToastApi | undefined {
  return useContext(ToastContext);
}
