
import jwt from 'jsonwebtoken'
import userModel from '../models/User.js'


const authMiddleware = async (req, res, next) => {
    try {
        const token = req.cookies?.token;
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required'
            })
        }

        const decoded = jwt.verify(token, process.env.JWT_TOKEN, {
            algorithms: ['HS256']
        })

        if (!decoded?.id) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authentication token'
            })
        }

        const user = await userModel.findById(decoded.id)

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User account no longer exists'
            })
        }

        req.user = user

        return next()

    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired authentication token'
            })
        }

        return next(error)
    }
}

export default authMiddleware
