"use client";

import { ImagePlus } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { readImage } from "@/lib/read-image";

/** Rasm tanlash maydoni. Qiymat: rasm manzili yoki bo'sh satr */
export function ImageUpload({ label, value, onChange, error }: { label: string; value: string; onChange: (src: string) => void; error?: string }) {
  const id = useId();
  const [failure, setFailure] = useState("");
  const message = failure || error;

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      onChange(await readImage(file));
      setFailure("");
    } catch (reason) {
      setFailure((reason as Error).message);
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
        {/* Yuklangan rasm data manzilida, next/image uni optimizatsiya qila olmaydi */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value && <img src={value} alt="" className="absolute inset-0 size-full object-cover" />}
        <span className={cn("flex items-center gap-2 rounded-sm px-3 py-2 text-small font-medium", value ? "absolute bottom-2 right-2 bg-black/85" : "text-muted")}>
          <ImagePlus className="size-4.5 text-gold" aria-hidden />
          {value ? "Almashtirish" : "Rasm tanlang"}
        </span>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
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
