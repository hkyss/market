import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentViewer } from "@/modules/identity";
import { SignUpForm } from "@/modules/identity/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Card } from "@/ui";

/** Reads the session on every request; never prerendered. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false, follow: true }
};

export default async function SignUpPage() {
  if (await currentViewer()) redirect("/account");
  const copy = dictionary(LOCALE);

  return (
    <div className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <h1 className="mb-3 text-3xl tracking-tightest">Create an account</h1>
      <p className="mb-8 text-sm text-[var(--content-muted)]">
        Orders you placed as a guest are added once your address is verified.
      </p>
      <Card padding="lg">
        <SignUpForm
          labels={{
            email: copy.forms.email,
            password: "Password",
            name: copy.forms.name,
            submit: "Create account",
            failed: copy.forms.failed
          }}
        />
      </Card>
      <p className="mt-6 text-sm text-[var(--content-muted)]">
        Already registered?{" "}
        <Link href="/sign-in" className="underline underline-offset-4 hover:text-[var(--accent)]">
          {copy.common.signIn}
        </Link>
      </p>
    </div>
  );
}
