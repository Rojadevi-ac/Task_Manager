const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { MONGODB_URI, NODE_ENV } = require('./env');

let memoryServer = null;

const connectInMemory = async () => {
  console.log('⚠️ [DB] Starting local mongodb-memory-server fallback...');
  memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log(`✅ [DB] Connected to in-memory MongoDB (${uri})`);
};

const connectDB = async () => {
  try {
    if (!MONGODB_URI) {
      await connectInMemory();
      return;
    }

    console.log(`[DB] Connecting to MongoDB: ${MONGODB_URI.replace(/:([^:@]{3,})@/, ':***@')}...`);
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log('✅ [DB] Connected successfully to MongoDB');
  } catch (error) {
    if (NODE_ENV !== 'production') {
      console.warn(`⚠️ [DB] Primary MongoDB connection failed (${error.message}). Falling back to in-memory MongoDB...`);
      try {
        await connectInMemory();
        return;
      } catch (fallbackErr) {
        console.error('❌ [DB] In-memory MongoDB fallback also failed:', fallbackErr.message);
      }
    } else {
      console.error('❌ [DB] Fatal error connecting to database:', error.message);
    }
    process.exit(1);
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.disconnect();
    if (memoryServer) {
      await memoryServer.stop();
      memoryServer = null;
    }
    console.log('✅ [DB] Disconnected from MongoDB');
  } catch (err) {
    console.error('Error disconnecting DB:', err.message);
  }
};

module.exports = { connectDB, connectInMemory, disconnectDB };
