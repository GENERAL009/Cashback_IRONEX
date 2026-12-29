import type { MetadataRoute } from "next";

/** Telefonning bosh ekraniga o'rnatiladigan ilova. Kabinetdan ochiladi, kirmagan odam kirish sahifasiga o'tadi. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/kabinet",
    name: "IRONEX Cashback",
    short_name: "IRONEX",
    description: "Ustalar uchun sodiqlik dasturi",
    lang: "uz",
    start_url: "/kabinet",
    scope: "/",
    display: "standalone",
    background_color: "#0b0a0c",
    theme_color: "#0b0a0c",
    icons: [
      { src: "/app-icon/192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon/512.png", sizes: "512x512", type: "image/png" },
      { src: "/app-icon/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
