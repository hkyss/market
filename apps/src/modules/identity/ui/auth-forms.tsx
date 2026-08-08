"use client";

import { useState, type FormEvent } from "react";
import { Button, Field, Input } from "@/ui";
import { signIn, signOut, signUp } from "./auth-client";

export interface AuthLabels {
  email: string;
  password: string;
  name: string;
  submit: string;
  failed: string;
}

function useAuthSubmit(redirectTo: string) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<{ error?: { message?: string } | null }>) {
    setPending(true);
    setError(undefined);
    const result = await action();
    if (result.error) {
      setPending(false);
      setError(result.error.message ?? "Something went wrong");
      return;
    }
    // The session cookie is set by the server, so a full navigation guarantees the
    // next render sees it; a client push can paint an unauthenticated frame first.
    window.location.assign(redirectTo);
  }

  return { error, pending, run };
}

export function SignInForm({
  labels,
  redirectTo = "/account"
}: {
  labels: AuthLabels;
  redirectTo?: string;
}) {
  const { error, pending, run } = useAuthSubmit(redirectTo);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(() =>
      signIn.email({
        email: String(data.get("email")),
        password: String(data.get("password"))
      })
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={labels.email} required>
        {(props) => <Input {...props} name="email" type="email" autoComplete="email" required />}
      </Field>
      <Field label={labels.password} required>
        {(props) => (
          <Input
            {...props}
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        )}
      </Field>
      {error ? (
        <p role="alert" className="text-sm text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={pending}>
        {labels.submit}
      </Button>
    </form>
  );
}

export function SignUpForm({
  labels,
  redirectTo = "/account"
}: {
  labels: AuthLabels;
  redirectTo?: string;
}) {
  const { error, pending, run } = useAuthSubmit(redirectTo);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(() =>
      signUp.email({
        name: String(data.get("name")),
        email: String(data.get("email")),
        password: String(data.get("password"))
      })
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={labels.name} required>
        {(props) => <Input {...props} name="name" autoComplete="name" required />}
      </Field>
      <Field label={labels.email} required>
        {(props) => <Input {...props} name="email" type="email" autoComplete="email" required />}
      </Field>
      <Field label={labels.password} required hint="At least 10 characters">
        {(props) => (
          <Input
            {...props}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
          />
        )}
      </Field>
      {error ? (
        <p role="alert" className="text-sm text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={pending}>
        {labels.submit}
      </Button>
    </form>
  );
}

export function SignOutButton({ label }: { label: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        void signOut().then(() => window.location.assign("/"));
      }}
    >
      {label}
    </Button>
  );
}
