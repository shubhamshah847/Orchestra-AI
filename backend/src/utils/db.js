import mongoose from 'mongoose'

export default async function connectDB() {
  const uri = process.env.MONGO_URI
  if (!uri) {
    throw new Error('MONGO_URI is not set. Add your MongoDB connection string to the environment.')
  }

  await mongoose.connect(uri)
  console.log('Connected to MongoDB')
}

