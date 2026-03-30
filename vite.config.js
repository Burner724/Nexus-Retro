import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  root: "src",
  base: "./",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@components": path.resolve(__dirname, "src", "components"),
      "@layouts": path.resolve(__dirname, "src", "layouts"),
      "@pages": path.resolve(__dirname, "src", "pages"),
      "@systems": path.resolve(__dirname, "src", "systems"),
      "@store": path.resolve(__dirname, "src", "store"),
      "@hooks": path.resolve(__dirname, "src", "hooks"),
      "@utils": path.resolve(__dirname, "src", "utils")
    }
  },
  build: {
    outDir: "../dist/renderer",
    emptyOutDir: true,
    chunkSizeWarningLimit: 900
  }
});
