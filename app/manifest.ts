import type { MetadataRoute } from "next";

/** Lets people add Hatag to their home screen, where it opens like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hatag",
    short_name: "Hatag",
    description: "Share and receive freely in your community.",
    start_url: "/",
    display: "standalone",
    background_color: "#f9f4ee",
    theme_color: "#f9f4ee",
    icons: [
      { src: "/app-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png" },
      {
        src: "/app-icon/maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
