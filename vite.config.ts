import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  // 本機單人使用，recharts 讓 bundle 超過預設 500 kB 警告門檻；不做 code splitting。
  build: { chunkSizeWarningLimit: 1000 },
  server: { host: "127.0.0.1", port: 55173, strictPort: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    env: { VITE_API_BASE_URL: "http://api.test" },
  },
});
