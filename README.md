# ISMP Frontend

React and TypeScript frontend foundation for the Greenhill Schools Incident and Service Management Platform (ISMP). The repository currently contains the app shell and an API health check; the SRS workflows and user-facing features are still to be implemented.

## Stack

- React 19 and TypeScript
- Vite for development and production builds
- Axios for HTTP requests
- TanStack Query for server-state fetching and caching
- Vitest, jsdom, and React Testing Library for component tests
- Nginx for the production Docker image

## Requirements

- Node.js 22.12 or newer in the 22.x line
- npm (included with Node.js)
- Docker with Docker Compose, if you want to run the container

## Run locally

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The development app calls the backend health endpoint and displays whether the API responds.

`VITE_API_BASE_URL` is the API base URL. It defaults to `http://localhost:8000/api/v1`; the health request appends `/health/`. Set it in `.env.local` when the API runs at another address. Vite reads this setting when the development server or production build starts.

Variables prefixed with `VITE_` are included in code sent to the browser. Use this setting for the public API URL only; never put passwords, private keys, or other secrets in it.

## Connecting to the backend

Every list the app renders (departments, categories, campuses, services, tickets) comes from the backend at `VITE_API_BASE_URL`. Nothing is bundled as sample data: if the backend cannot be reached, the affected screen shows an error with a **Try again** button.

- **Locally:** copy `.env.example` to `.env.local` and set the real address, for example `VITE_API_BASE_URL=https://ismp-backend.onrender.com/api/v1`. `.env.local` is ignored by git. Restart `npm run dev` after changing it — Vite reads the value when the server starts.
- **On Render:** add `VITE_API_BASE_URL` under the service's **Environment** settings (or in `render.yaml`), then trigger a new deploy. Vite inlines `VITE_*` values into the built files, so changing the variable alone does not update a running site; the redeploy is required.
- **CORS:** the backend must allow the frontend origin in its CORS configuration (`CORS_ALLOWED_ORIGINS`). Add both the local dev origin (for example `http://localhost:5173`) and the deployed frontend URL, or the browser will block every API call.
- In development, the browser console prints `ISMP API: <base URL>` once at startup so you can confirm which backend is in use. This log is not included in production builds.

## Tests and build

```sh
npm test
npm run test:watch
npm run build
```

`npm test` runs the Vitest suite once. `npm run test:watch` keeps Vitest open and reruns tests as files change. The tests use jsdom to provide a browser-like document and React Testing Library to render the app and make user-visible assertions.

The API client is mocked in `src/App.test.tsx`, so these are frontend component tests; they do not require a running backend or make network requests. The current tests cover two outcomes:

1. When the mocked health request succeeds with `{ status: "ok" }`, the page displays `API status: ok`.
2. When the mocked request fails, the page displays `API unavailable`.

Each test renders the app with a fresh TanStack Query client and turns off retries, so the result is isolated and deterministic. Add tests alongside each new component or interaction. Add separate integration tests when the frontend needs to verify real API behavior.

`npm run build` first runs the TypeScript compiler in no-output mode, then creates the optimized Vite bundle in `dist/`.

## Project layout

```text
src/
  api/client.ts       Axios client, API base URL, and health request
  App.tsx             Starter page and TanStack Query health state
  App.test.tsx        UI tests for healthy and unavailable API states
  main.tsx            React entry point and QueryClient provider
  setupTests.ts       Testing Library matchers
  index.css           Global styles
```

## Run with Docker

The Compose file builds the frontend image and serves it through Nginx on port 8080:

```sh
docker compose up --build
```

Open `http://localhost:8080`. The provided Compose build uses `http://localhost:8000/api/v1` for the API, so the backend should also be available on port 8000. To change the container's API address, update the `VITE_API_BASE_URL` build argument in `docker-compose.yml`, or pass the appropriate build argument when building the Docker image. Because Vite embeds this value during the build, changing a running container's environment does not change the already-built frontend.

Stop the container with `Ctrl+C`, then run `docker compose down`.

## Deploy the static frontend

This project includes a `render.yaml` blueprint configured for Render Static Sites:
- **Build Command:** `npm install --include=dev && npm run build` (ensures `typescript` and `vite` in devDependencies are installed even when `NODE_ENV=production`).
- **Publish Directory:** `./dist`
- **Node Version:** Node 22 (`NODE_VERSION: 22.12.0`, enforced via `.node-version`, `.nvmrc`, and `render.yaml`).
- **SPA Rewrites:** Catch-all rewrite (`/*` -> `/index.html`) so React Router subroutes (`/requests`, `/report-incident`, `/faqs`, etc.) do not 404 on page refresh or direct navigation.
- **Environment Variables:** Set `VITE_API_BASE_URL` in the Render environment settings to the deployed backend API URL (e.g., `https://ismp-backend.onrender.com/api/v1`). The backend must also include the deployed frontend origin in its `CORS_ALLOWED_ORIGINS`.

## GitHub Actions

The `Frontend CI` workflow runs on pushes to `dev` or `main` and on pull requests targeting either branch. It installs the locked npm dependencies, scans for unresolved merge-conflict markers, runs `npm test`, runs the TypeScript check and production build, and builds the Docker image. The workflow verifies the image can build; it does not publish or deploy it.

## Branch workflow

Create feature branches from `dev` and open pull requests into `dev`. Promote reviewed changes from `dev` to `main` through a pull request. Check the relevant Actions run before merging; required checks are not enforced for these private repositories under the current organization plan.

## Current scope

This is a project foundation, not the completed ISMP product. The health status panel is a connectivity example. Authentication, authorization, incident and service workflows, and production deployment configuration have not been implemented.
