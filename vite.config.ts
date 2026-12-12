import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 3001,
    proxy: {
      "/api": "http://127.0.0.1:8787",
    },
    allowedHosts: [
      "348ndmdica-3001.agent37.app",
      "pv-512d6ab3202f-a37l-3ec5715b-6c73-4a54-a835-69bca46a1f71.freebuff.site",
    ],
  },
});
