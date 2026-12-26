"use client";

import { Film, ImageIcon, ImagePlus, X } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

const megabytes = (bytes: number) => bytes / 1024 / 1024;

/** Bir nechta rasm va video tanlash. Fayllar formada turadi, serverga forma yuborilganda ketadi. */
export function MediaPicker({ label, hint, files, onChange, max, maxVideoMb, disabled }: {
  label: string; hint?: string; files: File[]; onChange: (files: File[]) => void; max: number; maxVideoMb: number; disabled?: boolean;
}) {
  const id = useId();
  const [failure, setFailure] = useState("");

  function add(picked: File[]) {
    const media = picked.filter((file) => /^(image|video)\//.test(file.type));
    const fitting = media.filter((file) => file.type.startsWith("image/") || megabytes(file.size) <= maxVideoMb);
    const next = [...files, ...fitting];
    if (media.length < picked.length) setFailure("Faqat rasm yoki video tanlang");
    else if (fitting.length < media.length) setFailure(`Video ${maxVideoMb} MB dan oshmasin`);
    else setFailure(next.length > max ? `Ko'pi bilan ${max} ta fayl yuboriladi` : "");
    onChange(next.slice(0, max));
  }

  const full = files.length >= max;
  return (
    <div>
      <p className="mb-1.5 text-small font-medium text-muted" aria-hidden>{label}</p>
      {files.length > 0 && (
        <ul className="mb-2 space-y-2">
          {files.map((file, index) => {
            const Icon = file.type.startsWith("video/") ? Film : ImageIcon;
            return (
              <li key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center gap-3 rounded-md border border-line bg-surface pl-3.5">
                <Icon className="size-4.5 shrink-0 text-gold" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <IconButton label={`${file.name}: olib tashlash`} disabled={disabled} onClick={() => onChange(files.filter((_, other) => other !== index))}>
                  <X className="size-4.5" aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      {!full && (
        <label
          htmlFor={id}
          className={cn(
            "flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed bg-surface px-3.5 text-muted transition-colors hover:border-gold has-focus-visible:border-gold",
            failure ? "border-error" : "border-line-strong",
          )}
        >
          <ImagePlus className="size-4.5 text-gold" aria-hidden />
          {files.length > 0 ? "Yana qo'shish" : "Rasm yoki video tanlang"}
          <input
            id={id}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
            disabled={disabled}
            aria-label={label}
            aria-describedby={failure || hint ? `${id}-note` : undefined}
            className="sr-only"
            onChange={(event) => {
              add(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
        </label>
      )}
      {(failure || hint) && <p id={`${id}-note`} role={failure ? "alert" : undefined} className={cn("mt-1.5 text-small", failure ? "text-error" : "text-muted")}>{failure || hint}</p>}
    </div>
  );
}
