import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
      // NSW Fisheries' server sends no CORS headers, so the browser asks us and we relay.
      "/nsw-mpa": {
        target: "https://spatial.industry.nsw.gov.au",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/nsw-mpa/, "")
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "map-vendor": ["leaflet", "react-leaflet", "esri-leaflet"]
        }
      }
    }
  }
});
