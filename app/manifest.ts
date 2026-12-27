import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Daymark",
    short_name: "Daymark",
    description: "Your workspace, notes, and daily focus.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f1f7f3",
    theme_color: "#f1f7f3",
    shortcuts: [
      { name: "My Day", url: "/my-day" },
      { name: "New note", url: "/notes/new" },
    ],
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
