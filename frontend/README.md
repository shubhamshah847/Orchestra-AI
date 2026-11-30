# Orchestra AI

The React and Vite frontend for the AI agent workspace.

## Local development

1. Start the backend on `http://localhost:3000`.
2. From this folder, install dependencies with `npm install`.
3. Start the frontend with `npm run dev`.

Vite proxies the frontend's API requests to the local backend.

## Production deployment

The repository's root `vercel.json` builds and serves the Vite frontend from
`frontend/dist`. Import the repository into Vercel with the project root set to
the repository root.

The backend must be deployed separately to a Node.js host. In Vercel's
Production environment, set `VITE_API_URL` to the backend's public origin
(without a trailing slash), for example:

```text
VITE_API_URL=https://api.example.com
```

Set these variables in the backend host's production environment:

```text
MONGO_URI=...
JWT_TOKEN=...
CORS_ORIGINS=https://orchestra.example.com
```

`CORS_ORIGINS` must contain the exact deployed frontend origin. Add any
provider API keys used by the backend there as well (`GROQ_API_KEY`,
`GROQ_WRITER_API_KEY`, and `API_NINJAS_KEY`).

Authentication uses secure, HTTP-only cookies in production. Use a custom
domain with the frontend and API on the same site (for example,
`app.example.com` and `api.example.com`) so browsers send the `SameSite=Lax`
cookie with authenticated requests. After setting `VITE_API_URL` in Vercel,
redeploy because Vite embeds it at build time.
