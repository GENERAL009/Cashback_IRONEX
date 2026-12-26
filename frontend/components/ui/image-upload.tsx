"use client";

import { ImagePlus, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { uploadImage } from "@/lib/api/media";
import type { Media } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { errorText } from "@/lib/use-action";

/** Rasm tanlanishi bilan serverga yuklanadi. Forma faqat uning raqamini saqlaydi. */
export function ImageUpload({ label, src, onChange, error }: { label: string; src: string | null; onChange: (image: Media) => void; error?: string }) {
  const id = useId();
  const [failure, setFailure] = useState("");
  const [uploading, setUploading] = useState(false);
  const message = failure || error;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setFailure("");
    try {
      onChange(await uploadImage(file));
    } catch (reason) {
      setFailure(errorText(reason));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-small font-medium text-muted" aria-hidden>{label}</p>
      <label
        htmlFor={id}
        className={cn(
          "relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed bg-surface transition-colors hover:border-gold has-focus-visible:border-gold",
          message ? "border-error" : "border-line-strong",
        )}
      >
        {/* Kichik oldindan ko'rinish, server uni allaqachon kichraytirgan */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt="" className="absolute inset-0 size-full object-cover" />}
        <span className={cn("flex items-center gap-2 rounded-sm px-3 py-2 text-small font-medium", src ? "absolute bottom-2 right-2 bg-black/85" : "text-muted")}>
          {uploading ? <LoaderCircle className="size-4.5 animate-spin text-gold" aria-hidden /> : <ImagePlus className="size-4.5 text-gold" aria-hidden />}
          {uploading ? "Yuklanmoqda" : src ? "Almashtirish" : "Rasm tanlang"}
        </span>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          aria-label={label}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-note` : undefined}
          className="sr-only"
          onChange={(event) => {
            onFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      {message && <p id={`${id}-note`} className="mt-1.5 text-small text-error">{message}</p>}
    </div>
  );
}
