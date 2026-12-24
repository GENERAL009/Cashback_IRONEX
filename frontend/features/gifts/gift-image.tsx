import Image from "next/image";
import { cn } from "@/lib/cn";

/** Admin yuklagan rasm data: manzilida bo'ladi, uni optimizatsiya qilib bo'lmaydi */
export function GiftImage({ src, alt, className, sizes = "(min-width: 1024px) 25vw, 50vw" }: { src: string; alt: string; className?: string; sizes?: string }) {
  return (
    <span className={cn("relative block overflow-hidden bg-black", className)}>
      <Image src={src} alt={alt} fill sizes={sizes} unoptimized={src.startsWith("data:")} className="object-cover" />
    </span>
  );
}
