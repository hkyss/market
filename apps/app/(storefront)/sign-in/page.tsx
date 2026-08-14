import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentViewer } from "@/modules/identity";
import { SignInForm } from "@/modules/identity/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Card } from "@/ui";

/** Reads the session on every request; never prerendered. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: dictionary(LOCALE).common.signIn,
  robots: { index: false, follow: true }
};

export default async function SignInPage() {
  if (await currentViewer()) redirect("/account");
  const copy = dictionary(LOCALE);

  return (
    <div className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <h1 className="mb-8 text-3xl tracking-tightest">{copy.common.signIn}</h1>
      <Card padding="lg">
        <SignInForm
          labels={{
            email: copy.forms.email,
            password: "Password",
            name: copy.forms.name,
            submit: copy.common.signIn,
            failed: copy.forms.failed
          }}
        />
      </Card>
      <p className="mt-6 text-sm text-[var(--content-muted)]">
        No account yet?{" "}
        <Link href="/sign-up" className="underline underline-offset-4 hover:text-[var(--accent)]">
          Create one
        </Link>
      </p>
    </div>
  );
}
