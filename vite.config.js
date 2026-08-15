import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./", // relative asset paths so this works at any deploy subpath (e.g. GitHub Pages project sites)

  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false, // we register manually in src/main.js to show update/offline toasts
      includeAssets: ["icons/apple-touch-icon.png"],
      manifest: {
        name: "Sensor Hand Tracker",
        short_name: "HandTracker",
        description:
          "A browser-based hand-tracking instrument: glowing sensor overlay, gesture and activity recognition, and air drawing.",
        theme_color: "#0a0f0d",
        background_color: "#0a0f0d",
        display: "standalone",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Precache the app shell (HTML/CSS/JS/icons from the build), then
        // runtime-cache the MediaPipe CDN + model files the first time
        // they're fetched, so the whole tracking pipeline works offline
        // after a single successful load.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === "https://cdn.jsdelivr.net",
            handler: "CacheFirst",
            options: {
              cacheName: "mediapipe-cdn-cache",
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.origin === "https://storage.googleapis.com",
            handler: "CacheFirst",
            options: {
              cacheName: "mediapipe-model-cache",
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com",
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
