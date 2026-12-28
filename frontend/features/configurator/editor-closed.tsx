import { Construction } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

/** Tahrirlagich yopiq paytda uning sahifasida turadi */
export function EditorClosed({ text, href, back }: { text: string; href: string; back: string }) {
  return <EmptyState icon={Construction} title="Bu bo'lim ishlab chiqilmoqda" text={text} action={<ButtonLink href={href}>{back}</ButtonLink>} />;
}
