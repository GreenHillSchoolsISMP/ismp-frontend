// vite.config.ts
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cacheVersion, stampServiceWorker } from "./src/utils/swBuild.ts";

const SERVICE_WORKER_FILE = new URL("./dist/sw.js", import.meta.url);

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

/**
 * Rewrites the version line of the copied service worker with a value unique to
 * this build. Without it a deploy that only changes the app would ship the same
 * sw.js, the browser would see no change and the installed app would keep the
 * old worker; with it, every deploy installs the new one.
 */
function stampServiceWorkerFile(version: string): Plugin {
  return {
    name: "ismp-service-worker-version",
    apply: "build",
    enforce: "post",
    closeBundle() {
      // `apply: "build"`, so this only ever touches the built copy in dist; the
      // source in public/ keeps its own version for the service worker tests.
      if (!existsSync(SERVICE_WORKER_FILE)) return;
      const source = readFileSync(SERVICE_WORKER_FILE, "utf-8");
      writeFileSync(SERVICE_WORKER_FILE, stampServiceWorker(source, version));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Both stamps are read once, so the label in Settings and the service worker
  // version describe the same build.
  const startedAt = new Date();
  const commit = gitCommit(env);
  const date = buildDate(startedAt);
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
    __GIT_COMMIT__: JSON.stringify(commit),
    __BUILD_DATE__: JSON.stringify(date),
  },
  plugins: [
    react(),
    tailwindcss(),
    stampServiceWorkerFile(cacheVersion(startedAt, commit)),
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
