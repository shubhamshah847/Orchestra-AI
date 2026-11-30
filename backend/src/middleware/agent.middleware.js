
import Agent from "../models/agent.model.js"
export async function agentMiddleware(req, res, next) {
    try {
        const user = req.user

        if (!user?._id) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required'
            })
        }

        const  agentID  = req.params.agentID
         console.log(agentID)
        if (!agentID) {
            return res.status(400).json({
                success: false,
                message: 'Agent ID is required'
            })
        }

        const agent = await Agent.findOne({
            _id: agentID,
            userId: user._id
        }).lean()
        console.log(agent)

        if (!agent) {
            return res.status(404).json({
                success: false,
                message: 'Agent not found'
            })
        }

        req.currentUser = {
            id: user._id.toString(),
            name: user.name,
            email: user.email
        }
        console.log(agent)

        req.agent = agent

        return next()

    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(400).json({
                success: false,
                message: 'Invalid agent ID'
            })
        }

        return next(error)
    }
}
