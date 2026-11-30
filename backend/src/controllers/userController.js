import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'

const editableFields = ['name', 'email', 'password']

function isObjectPayload(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function sendDatabaseError(res, error) {
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'A user with that email already exists',
    })
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      success: false,
      message: error.message,
    })
  }

  console.error('User request failed:', error)
  return res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred',
  })
}

export async function registerUser(req, res) {
  if (!isObjectPayload(req.body)) {
    return res.status(400).json({ success: false, message: 'Provide name, email, and password' })
  }

  const { name, email, password } = req.body
  if (![name, email, password].every((value) => typeof value === 'string' && value.trim())) {
    return res.status(400).json({ success: false, message: 'Provide name, email, and password' })
  }

  try {
    const user = await User.create({ name, email, password })
    const jwtToken = jwt.sign(
      { id: user._id },
      process.env.JWT_TOKEN,
      { expiresIn: '7d' },
    )
    console.log(user._id)
    res.cookie('token', jwtToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    })
    return res.status(201).json({ success: true, user: user.toJSON() })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}

export async function loginUser(req, res) {
  if (!isObjectPayload(req.body)) {
    return res.status(400).json({ success: false, message: 'Provide email and password' })
  }

  const { email, password } = req.body
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ success: false, message: 'Provide email and password' })
  }

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password')
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' })
    }

    const jwtToken = jwt.sign(
      { id: user._id },
      process.env.JWT_TOKEN,
      { expiresIn: '7d' },
    )
    res.cookie('token', jwtToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    })
    return res.status(200).json({ message: 'Login successful' })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}

export function logoutUser(_req, res) {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  })
  return res.status(200).json({ success: true, message: 'Logout successful' })
}

export async function updateUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid user ID' })
  }

  const updates = req.body
  if (!isObjectPayload(updates)) {
    return res.status(400).json({ success: false, message: 'Provide fields to update' })
  }

  const fields = Object.keys(updates)
  if (
    fields.length === 0 ||
    fields.some((field) => !editableFields.includes(field)) ||
    (req.method === 'PUT' && editableFields.some((field) => !fields.includes(field)))
  ) {
    return res.status(400).json({
      success: false,
      message: req.method === 'PUT'
        ? 'PUT requires name, email, and password; PATCH accepts one or more of those fields'
        : 'Only name, email, and password can be updated',
    })
  }

  if (fields.some((field) => typeof updates[field] !== 'string' || !updates[field].trim())) {
    return res.status(400).json({ success: false, message: 'Updated fields must be non-empty strings' })
  }

  try {
    const user = await User.findById(req.params.id).select('+password')
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    for (const field of fields) {
      user[field] = updates[field]
    }

    await user.save()
    return res.status(200).json({ success: true, user: user.toJSON() })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}

export async function deleteUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid user ID' })
  }

  try {
    const user = await User.findByIdAndDelete(req.params.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    return res.status(200).json({ success: true, message: 'User deleted' })
  } catch (error) {
    return sendDatabaseError(res, error)
  }
}
