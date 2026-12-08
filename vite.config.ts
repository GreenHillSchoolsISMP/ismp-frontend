// vite.config.ts
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * The commit this bundle was built from.
 *
 * The container build copies the source into /srv/frontend, which is not a git
 * repository, so the commit is handed in as a build arg and wins over asking
 * git. When neither is there the build still runs; it just says "unknown".
 */
function gitCommit(env: Record<string, string>): string {
  const given = (env.GIT_COMMIT || env.VITE_GIT_COMMIT || "").trim();
  if (given) return given;
  try {
    return execSync("git rev-parse --short HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "unknown";
  }
}

function packageVersion(): string {
  try {
    const raw = readFileSync(new URL("./package.json", import.meta.url), "utf-8");
    return (JSON.parse(raw) as { version?: string }).version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

/**
 * The wall clock of the machine running this build, read when the config loads
 * — i.e. the moment the build starts. It is deliberately not the commit date,
 * so two deploys of one commit are told apart.
 */
function buildDate(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return `${day} ${time}`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // `npm run dev` forwards /api/* to this backend, so the page and the API
  // share one origin, exactly as Caddy does on the droplet. Point it at a
  // local backend with VITE_DEV_PROXY_TARGET=http://localhost:8000 in .env.local.
  const backend =
    env.VITE_DEV_PROXY_TARGET || "https://ismp.greenhillacademy.ac.ug";

  return {
  // Stamped into the bundle at build time, so Settings can show exactly what
  // is deployed without anyone remembering to update a number by hand.
  define: {
    __APP_VERSION__: JSON.stringify(packageVersion()),
    __GIT_COMMIT__: JSON.stringify(gitCommit(env)),
    __BUILD_DATE__: JSON.stringify(buildDate()),
  },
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
