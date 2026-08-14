"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/ui";
import { uploadProductImageAction } from "../application/upload-action";

export interface ImageUploaderProps {
  productId: string;
  labels: { add: string; uploading: string };
}

/**
 * Resizing happens on the server during upload, not on request, so this hands
 * over the original and waits. A large photograph takes a moment; the control
 * says so rather than looking broken.
 */
export function ImageUploader({ productId, labels }: ImageUploaderProps) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>(undefined);

  const upload = (file: File): void => {
    setError(undefined);
    const formData = new FormData();
    formData.set("productId", productId);
    formData.set("file", file);

    startTransition(async () => {
      const result = await uploadProductImageAction(formData);
      if (!result.ok) setError(result.message ?? "Upload failed");
      if (input.current) input.current.value = "";
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        aria-label={labels.add}
        onChange={(changeEvent) => {
          const file = changeEvent.target.files?.[0];
          if (file) upload(file);
        }}
      />
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => input.current?.click()}
      >
        <ImagePlus className="size-4" />
        {pending ? labels.uploading : labels.add}
      </Button>
      {error ? (
        <p role="alert" className="text-2xs text-[var(--color-critical)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
