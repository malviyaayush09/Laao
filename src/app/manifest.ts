import type { MetadataRoute } from "next";
import { THEME_COLOR } from "@/lib/theme-color";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Laao: get it brought home",
    short_name: "Laao",
    description: "Match travellers flying into India with people who want something bought abroad.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: THEME_COLOR.shell,
    theme_color: THEME_COLOR.shell,
    lang: "en-IN",
    categories: ["shopping", "travel", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
