import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages publishes this project under /Office-PDF-Pro/
export default defineConfig({
  base: "/Office-PDF-Pro/",
  plugins: [react()]
});