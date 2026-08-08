"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ShoppingBag } from "lucide-react";
import { Button } from "@/ui";
import { addToCartAction } from "../application/actions";

export interface AddToCartProps {
  variantId: string;
  disabled?: boolean;
  labels: { add: string; added: string; unavailable: string };
}

export function AddToCart({ variantId, disabled, labels }: AddToCartProps) {
  const [pending, startTransition] = useTransition();
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string>();
  const router = useRouter();

  function submit(): void {
    setError(undefined);
    startTransition(async () => {
      const data = new FormData();
      data.set("variantId", variantId);
      data.set("quantity", "1");
      const result = await addToCartAction(data);
      if (!result.ok) {
        setError(result.message ?? labels.unavailable);
        return;
      }
      setAdded(true);
      router.refresh();
      setTimeout(() => setAdded(false), 2500);
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <Button size="lg" onClick={submit} disabled={disabled || pending}>
        {added ? <Check /> : <ShoppingBag />}
        {added ? labels.added : labels.add}
      </Button>
      {error ? <p className="text-2xs text-[var(--color-critical)]">{error}</p> : null}
    </div>
  );
}
