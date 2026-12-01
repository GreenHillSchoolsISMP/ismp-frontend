// vite.config.ts
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // `npm run dev` forwards /api/* to this backend, so the page and the API
  // share one origin, exactly as Caddy does on the droplet. Point it at a
  // local backend with VITE_DEV_PROXY_TARGET=http://localhost:8000 in .env.local.
  const backend =
    env.VITE_DEV_PROXY_TARGET || "https://ismp.greenhillacademy.ac.ug";

  return {
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      "/api": { target: backend, changeOrigin: true, secure: false },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Keep rarely-changing libraries in their own files so they stay
        // cached across deploys.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/react-router|@remix-run/.test(id)) return "router";
          if (/@tanstack|axios/.test(id)) return "data";
          if (/lucide-react|react-icons/.test(id)) return "icons";
          if (/[\/]react(-dom)?[\/]|scheduler/.test(id)) return "react";
          return undefined;
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/setupTests.ts"],
    restoreMocks: true,
    testTimeout: 15000,
  },
  };
});
