import { Gift } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/cn";

/** Rasm backenddan tayyor kichraytirilgan holda keladi. `eager`: sahifa ochilganda darrov ko'rinadigan rasm */
export function GiftImage({ src, alt, eager, className }: { src: string | null; alt: string; eager?: boolean; className?: string }) {
  return (
    <span className={cn("relative grid place-items-center overflow-hidden bg-black", className)}>
      {src ? <Image src={src} alt={alt} fill unoptimized loading={eager ? "eager" : "lazy"} className="object-cover" /> : <Gift className="size-1/4 max-h-10 min-h-5 text-line-strong" aria-label={alt || undefined} aria-hidden={!alt} />}
    </span>
  );
}
