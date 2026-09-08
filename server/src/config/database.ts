import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.connection.on('error', (error) => {
  console.error('MongoDB connection error:', error.message);
});

export async function connectToDatabase(): Promise<void> {
  try {
    const uri = env.MONGODB_URI.trim();

    if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
      throw new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://');
    }

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5_000,
    });

    console.info(`Connected to MongoDB (${mongoose.connection.name}).`);
  } catch (error) {
    console.error('Unable to connect to MongoDB.', error);
    throw error;
  }
}

export async function disconnectFromDatabase(): Promise<void> {
  await mongoose.disconnect();
}