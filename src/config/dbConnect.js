import mongoose from 'mongoose';

async function dbConnect() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI must be set in the environment');
  }

  await mongoose.connect(mongoUri);
}

export default dbConnect;
