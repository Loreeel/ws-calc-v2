import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // На GitHub Pages сайт живёт в подпапке /<repo>/ — путь задаёт CI через BASE_PATH
  base: process.env.BASE_PATH || "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  server: {
    // В разработке /api проксируется на бекенд
    proxy: { "/api": "http://localhost:3000" },
  },
});
