import mongoose from 'mongoose'
import Agent, { AGENT_TOOL_IDS } from '../models/agent.model.js'

const editableFields = ['name', 'description', 'instructions', 'model', 'tools', 'status']
const agentStatuses = ['draft', 'active', 'paused']

function isObjectPayload(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validateAgentPayload(payload, { requireCoreFields = false } = {}) {
  if (!isObjectPayload(payload)) {
    return 'Provide agent fields'
  }

  const fields = Object.keys(payload)
  if (
    fields.length === 0 ||
    fields.some((field) => !editableFields.includes(field))
  ) {
    return 'Provide valid agent fields'
  }

  if (
    requireCoreFields &&
    (!fields.includes('name') || !fields.includes('instructions'))
  ) {
    return 'Name and instructions are required'
  }

  if (
    ['name', 'instructions'].some(
      (field) =>
        field in payload &&
        (typeof payload[field] !== 'string' || !payload[field].trim()),
    )
  ) {
    return 'Name and instructions must be non-empty strings'
  }

  if ('description' in payload && typeof payload.description !== 'string') {
    return 'Description must be a string'
  }

  if ('model' in payload) {
    if (!isObjectPayload(payload.model)) {
      return 'Model must be an object'
    }

    const modelFields = Object.keys(payload.model)
    if (
      modelFields.some((field) => !['provider', 'modelId'].includes(field)) ||
      modelFields.some(
        (field) =>
          typeof payload.model[field] !== 'string' ||
          !payload.model[field].trim(),
      )
    ) {
      return 'Model must contain valid provider or modelId fields'
    }
  }

  if ('tools' in payload) {
    if (
      !Array.isArray(payload.tools) ||
      payload.tools.some(
        (tool) =>
          !isObjectPayload(tool) ||
          Object.keys(tool).some((field) => !['toolId', 'enabled'].includes(field)) ||
          typeof tool.toolId !== 'string' ||
          !AGENT_TOOL_IDS.includes(tool.toolId) ||
          ('enabled' in tool && typeof tool.enabled !== 'boolean'),
      )
    ) {
      return `Tools must be an array of valid tool objects with toolId values: ${AGENT_TOOL_IDS.join(', ')}`
    }
  }

  if ('status' in payload && !agentStatuses.includes(payload.status)) {
    return 'Status must be draft, active, or paused'
  }

  return null
}

function sendDatabaseError(res, error) {
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'An agent with this name already exists',
    })
  }

  if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError
  ) {
    return res.status(400).json({ success: false, message: error.message })
  }

  console.error('Agent request failed:', error)
  return res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred',
  })
}

function isValidAgentId(id) {
  return mongoose.isValidObjectId(id)
}

export async function createAgent(req, res) {
  const validationError = validateAgentPayload(req.body, { requireCoreFields: true })
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError })
  }

  try {
    const existingAgent = await Agent.exists({
      userId: req.user._id,
      name: req.body.name.trim(),
    })
    if (existingAgent) {
      return res.status(409).json({
        success: false,
        message: 'An agent with this name already exists',
      })
    }

    const agent = await Agent.create({
      ...req.body,
      userId: req.user._id,
    })
    console.log(agent._id)
    return res.status(201).json({ success: true, agent })
  } catch (error) {
    console.log(error)
    return sendDatabaseError(res, error)
  }
}

export async function listAgents(req, res) {
  try {
    const agents = await Agent.find({ userId: req.user._id }).sort({ updatedAt: -1 })
    return res.status(200).json({ success: true, agents })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}

export async function getAgent(req, res) {
  if (!isValidAgentId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid agent ID' })
  }

  try {
    const agent = await Agent.findOne({
      _id: req.params.id,
      userId: req.user._id,
    })
    if (!agent) {
      return res.status(404).json({ success: false, message: 'Agent not found' })
    }

    return res.status(200).json({ success: true, agent })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}

export async function updateAgent(req, res) {
  if (!isValidAgentId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid agent ID' })
  }

  const validationError = validateAgentPayload(req.body, {
    requireCoreFields: req.method === 'PUT',
  })
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError })
  }

  try {
    const agent = await Agent.findOne({
      _id: req.params.id,
      userId: req.user._id,
    })
    if (!agent) {
      return res.status(404).json({ success: false, message: 'Agent not found' })
    }

    for (const [field, value] of Object.entries(req.body)) {
      agent[field] = value
    }

    await agent.save()
    return res.status(200).json({ success: true, agent })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}

export async function deleteAgent(req, res) {
  if (!isValidAgentId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid agent ID' })
  }

  try {
    const agent = await Agent.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    })
    if (!agent) {
      return res.status(404).json({ success: false, message: 'Agent not found' })
    }

    return res.status(200).json({ success: true, message: 'Agent deleted' })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}
