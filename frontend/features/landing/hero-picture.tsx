import { getImageProps } from "next/image";

/** Telefonda tik, keng ekranda yotiq surat. Brauzer faqat bittasini yuklaydi. */
export function HeroPicture({ className }: { className?: string }) {
  const common = { alt: "Profnastil tomli uy", sizes: "100vw" };
  const { props: { srcSet: wide } } = getImageProps({ ...common, src: "/images/house-wide.webp", width: 1920, height: 1100 });
  const { props: { srcSet: tall, ...rest } } = getImageProps({ ...common, src: "/images/house-tall.webp", width: 900, height: 1100 });
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={wide} sizes="100vw" />
      <source srcSet={tall} sizes="100vw" />
      <img {...rest} loading="eager" fetchPriority="high" className={className} />
    </picture>
  );
}
