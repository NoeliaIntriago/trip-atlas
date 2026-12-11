import type { MetadataRoute } from "next";

/** "Add to home screen" on phones: the app's name and its icon (the folded map with a trip on it). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Trip Atlas",
    short_name: "Trip Atlas",
    start_url: "/atlas",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1f3a6e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
