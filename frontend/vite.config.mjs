import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// Only these settings are meant for the browser. Do not expose the backend environment.
const clientKeys = [
  "REACT_APP_BACKEND_URL",
  "REACT_APP_SUPABASE_URL",
  "REACT_APP_SUPABASE_ANON_KEY",
  "REACT_APP_QIRAAT_ENABLED",
  "REACT_APP_PUBLIC_EMAIL_ENABLED",
  "REACT_APP_STUDY_SYNC_ENABLED",
];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "REACT_APP_");
  return {
    plugins: [react()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    define: Object.fromEntries(clientKeys.map(key => [
      "process.env." + key, JSON.stringify(env[key] || ""),
    ])),
    test: {
      globals: true,
      environment: "jsdom",
      include: ["src/**/*.test.{js,jsx}"],
      maxWorkers: 3,
    },
    server: {
      host: "127.0.0.1",
      port: Number(process.env.PORT || 3000),
      strictPort: true,
      hmr: { path: "/ws" },
    },
    build: {
      outDir: process.env.BUILD_PATH || "build",
      sourcemap: false,
      manifest: true,
    },
  };
});
