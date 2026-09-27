# Frontend development

This repository contains the React and TypeScript frontend for the Greenhill ISMP.

## Local setup

Use Node.js 22.12 or newer in the 22.x line. Install dependencies with npm ci, then start the Vite development server with npm run dev.

Set VITE_API_BASE_URL in your local environment to the backend API base URL. The default is http://localhost:8000/api/v1.

## Quality checks

Run npm test for the Vitest and React Testing Library suite. Run npm run build to type-check and create the production bundle. The GitHub Actions workflow runs tests, the production build, a merge-marker scan, and a Docker image build on pushes and pull requests to dev and main.

## Branch flow

Create feature branches from dev and open pull requests into dev. Promote reviewed changes from dev to main through a pull request. GitHub currently cannot enforce required checks on these private repositories under the organization plan, so review the Actions results before merging.