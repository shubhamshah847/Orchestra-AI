# Orchestra AI

Orchestra AI is a web workspace for creating and chatting with focused AI
agents. Configure an agent's instructions, model, and tools, then manage your
agents from one dashboard.

## Features

- Register and sign in to a personal workspace.
- Create, edit, search, and manage AI agents.
- Chat with agents and approve supported tool actions.
- Use web research and weather tools.

## Tech stack

- **Frontend:** React, Vite
- **Backend:** Node.js, Express
- **Database:** MongoDB with Mongoose
- **AI workflows:** LangChain and LangGraph

## Project structure

```text
backend/    Express API, authentication, MongoDB models, and AI workflows
frontend/   React application
vercel.json Vercel frontend build configuration
```

## Requirements

- Node.js 22 or newer and npm
- A MongoDB database
- Groq API credentials for AI responses
- Optional API credentials for the tools you use (Tavily web search and
  API Ninjas weather)

## Run locally

1. Install and start the backend:

   ```sh
   cd backend
   npm ci
   ```

   Create `backend/.env` with the required settings, then run `npm run dev`:

   ```dotenv
   MONGO_URI=mongodb://127.0.0.1:27017/orchestra-ai
   JWT_TOKEN=replace-with-a-long-random-secret
   GROQ_API_KEY=your-groq-api-key
   GROQ_WRITER_API_KEY=your-groq-writer-api-key
   ```

   Add these optional keys if you want to use their tools:

   ```dotenv
   TAVILY_API_KEY=your-tavily-api-key
   API_NINJAS_KEY=your-api-ninjas-key
   ```

   Start the backend from the `backend` folder:

   ```sh
   npm run dev
   ```

2. In a second terminal, install and start the frontend:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

3. Open the local URL printed by Vite (normally `http://localhost:5173`).
   Vite proxies API requests to the backend at `http://localhost:3000`.

Never commit `.env` files or put private API keys in frontend variables. Only
the public backend URL belongs in `VITE_API_URL`.

## Production deployment

### Frontend on Vercel

1. Import this repository into Vercel and keep the project root set to the
   repository root. The root `vercel.json` installs frontend dependencies,
   runs the production build, and serves `frontend/dist`.
2. Deploy the backend separately to a Node.js host with network access to your
   MongoDB database.
3. In the Vercel project's **Production** environment variables, set:

   ```text
   VITE_API_URL=https://api.example.com
   ```

   Use the backend's public origin without a trailing slash. This is a
   build-time variable, so redeploy after changing it.

### Backend environment

Set these variables in the backend host's production environment:

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `JWT_TOKEN` | Secret used to sign authentication tokens |
| `CORS_ORIGINS` | Comma-separated list of exact frontend origins allowed by CORS |
| `GROQ_API_KEY` | Groq credentials for agent responses |
| `GROQ_WRITER_API_KEY` | Groq credentials for the writing workflow |
| `TAVILY_API_KEY` | Optional; enables web research |
| `API_NINJAS_KEY` | Optional; enables weather lookups |
| `NODE_ENV` | Set to `production` to enable secure authentication cookies |
| `PORT` | Usually supplied by the backend host |

For cookie-based authentication, use a custom domain that puts the frontend
and API on the same site, such as `app.example.com` and `api.example.com`.
Set `CORS_ORIGINS` to the exact frontend origin (for example,
`https://app.example.com`). The backend allows local Vite origins by default
for development only.

## Useful commands

Run these from the repository root:

```sh
npm --prefix frontend run build
npm --prefix frontend run lint
```

## License

No license has been specified for this project.
