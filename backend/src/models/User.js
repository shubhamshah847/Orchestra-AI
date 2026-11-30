import mongoose from 'mongoose'
import { promisify } from 'node:util'
import { randomBytes, scrypt as callbackScrypt, timingSafeEqual } from 'node:crypto'

const scrypt = promisify(callbackScrypt)

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address'],
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, result) {
        delete result.password
        delete result.__v
        return result
      },
    },
  },
)

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return

  const salt = randomBytes(16).toString('hex')
  const hash = await scrypt(this.password, salt, 64)
  this.password = `${salt}:${Buffer.from(hash).toString('hex')}`
})

userSchema.methods.comparePassword = async function (candidatePassword) {
  const [salt, savedHash] = this.password.split(':')
  if (!salt || !savedHash) return false

  const candidateHash = Buffer.from(
    await scrypt(candidatePassword, salt, Buffer.from(savedHash, 'hex').length),
  )
  const savedHashBuffer = Buffer.from(savedHash, 'hex')

  return (
    candidateHash.length === savedHashBuffer.length &&
    timingSafeEqual(candidateHash, savedHashBuffer)
  )
}

const User = mongoose.model('User', userSchema)

export default User
