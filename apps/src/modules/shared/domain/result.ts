export type Result<T, E = AppError> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function unwrap<T, E>(result: Result<T, E>): T {
  if (!result.ok) {
    throw result.error instanceof Error ? result.error : new Error(String(result.error));
  }
  return result.value;
}

export type AppErrorCode =
  | "not_found"
  | "conflict"
  | "validation"
  | "forbidden"
  | "unauthenticated"
  | "out_of_stock"
  | "payment_failed"
  | "unavailable";

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(code: AppErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.details = details;
  }

  static notFound(resource: string, id?: string): AppError {
    return new AppError("not_found", `${resource} not found`, id ? { id } : {});
  }

  static conflict(message: string, details?: Record<string, unknown>): AppError {
    return new AppError("conflict", message, details);
  }

  static validation(message: string, details?: Record<string, unknown>): AppError {
    return new AppError("validation", message, details);
  }

  static forbidden(message = "Forbidden"): AppError {
    return new AppError("forbidden", message);
  }

  static unauthenticated(message = "Sign in required"): AppError {
    return new AppError("unauthenticated", message);
  }

  static outOfStock(variantId: string, available: number): AppError {
    return new AppError("out_of_stock", "Not enough stock", { variantId, available });
  }
}
