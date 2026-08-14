"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Star } from "lucide-react";
import { Button, Dialog, DialogContent, DialogTrigger, Field, Input, Textarea, cn } from "@/ui";
import { submitReviewAction, type ReviewResult } from "../application/actions";

export interface WriteReviewProps {
  productId: string;
  labels: {
    trigger: string;
    title: string;
    rating: string;
    reviewTitle: string;
    photos: string;
    photosHint: string;
    body: string;
    send: string;
    sent: string;
    signInRequired: string;
    failed: string;
  };
}

export function WriteReview({ productId, labels }: WriteReviewProps) {
  const [rating, setRating] = useState(5);
  const [result, setResult] = useState<ReviewResult>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    const outcome = await submitReviewAction(new FormData(form));
    setPending(false);
    setResult(outcome);
    if (outcome.ok) form.reset();
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {labels.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent title={labels.title}>
        {result?.ok ? (
          <p role="status" className="text-sm text-[var(--color-positive)]">
            {labels.sent}
          </p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <input type="hidden" name="productId" value={productId} />
            <input type="hidden" name="rating" value={rating} />

            <fieldset>
              <legend className="mb-2 text-xs font-medium tracking-wide text-[var(--content-muted)]">
                {labels.rating}
              </legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value}`}
                    aria-pressed={rating === value}
                    onClick={() => setRating(value)}
                    className="rounded-sm p-0.5"
                  >
                    <Star
                      className={cn(
                        "size-5",
                        value <= rating
                          ? "fill-[var(--accent)] text-[var(--accent)]"
                          : "text-[var(--line-strong)]"
                      )}
                    />
                  </button>
                ))}
              </div>
            </fieldset>

            <Field label={labels.reviewTitle}>
              {(props) => <Input {...props} name="title" maxLength={140} />}
            </Field>
            <Field label={labels.body} required hint="At least 20 characters">
              {(props) => <Textarea {...props} name="body" rows={5} />}
            </Field>
            <Field label={labels.photos} hint={labels.photosHint}>
              {(props) => (
                <input
                  {...props}
                  type="file"
                  name="photos"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  className="text-sm file:mr-3 file:rounded-md file:border file:border-[var(--line-strong)] file:bg-transparent file:px-3 file:py-1.5 file:text-sm"
                />
              )}
            </Field>

            {result && !result.ok ? (
              <p role="alert" className="text-sm text-[var(--color-critical)]">
                {result.reason === "unauthenticated" ? (
                  <>
                    {labels.signInRequired}{" "}
                    <Link href="/sign-in" className="underline underline-offset-4">
                      Sign in
                    </Link>
                  </>
                ) : result.reason === "duplicate" ? (
                  "You have already reviewed this product."
                ) : (
                  (result.message ?? labels.failed)
                )}
              </p>
            ) : null}

            <Button type="submit" disabled={pending}>
              {labels.send}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
