import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const path = relative => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  root: path("./frontend"),
  cacheDir: path("./node_modules/.vite"),
  plugins: [react()],
  server: {
    cors: false,
    fs: { allow: [path("./frontend"), path("./node_modules")] },
  },
  build: {
    outDir: path("./dist"),
    emptyOutDir: true,
  },
});
