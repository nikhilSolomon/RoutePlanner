import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Relative paths, so the built app works from any folder of any host.
  base: "./",
  server: { port: 5173, strictPort: true },
  preview: { port: 4174, strictPort: true },
});
