import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import connectDB from './src/utils/db.js'
import userRoutes from './src/routes/userRoutes.js'
import agentRoutes from './src/routes/agentRoutes.js'
import authMiddleware from './src/middleware/auth.middleware.js'
import authRoute from './src/routes/userRoutes.js'
import path from "path";
import { agentMiddleware } from './src/middleware/agent.middleware.js'
import { agentAi, chatAi, resumeAgentGraph } from './src/utils/aiAgent.js'

import cookieParser from "cookie-parser";
const app = express()

const allowedOrigins = (
  process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}))
app.use(cookieParser());
app.use(express.json())


app.use(express.static("public"))

const port = process.env.PORT || 3000


app.use('/auth', authRoute)
app.use('/api/users', authMiddleware, userRoutes)
app.use('/api/agents', agentRoutes)


app.post('/message/ai', authMiddleware, chatAi)
app.post('/message/agent/:agentID', authMiddleware, agentMiddleware, agentAi)
app.post('/resume-agent/:agentID', authMiddleware, agentMiddleware, resumeAgentGraph)

app.get("/{*splat}", (req, res) => {
  res.sendFile(path.resolve("public", "index.html"))
})


connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server is running at http://localhost:${port}`)
    })
  })
  .catch((error) => {
    console.error('Failed to start the server:', error.message)
    process.exitCode = 1
  })