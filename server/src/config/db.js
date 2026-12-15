const mongoose = require('mongoose');
const { MONGODB_URI, NODE_ENV } = require('./env');

let memoryServer = null;
let connectPromise = null;

const connectInMemory = async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  console.log('⚠️ [DB] Starting local mongodb-memory-server fallback...');
  memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log(`✅ [DB] Connected to in-memory MongoDB (${uri})`);
};

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    try {
      if (!MONGODB_URI) {
        if (process.env.VERCEL) {
          throw new Error('MONGODB_URI is required in Vercel deployment environment.');
        }
        await connectInMemory();
        return mongoose.connection;
      }

      console.log(`[DB] Connecting to MongoDB: ${MONGODB_URI.replace(/:([^:@]{3,})@/, ':***@')}...`);
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
      console.log('✅ [DB] Connected successfully to MongoDB');
      return mongoose.connection;
    } catch (error) {
      if (NODE_ENV !== 'production' && !process.env.VERCEL) {
        console.warn(`⚠️ [DB] Primary MongoDB connection failed (${error.message}). Falling back to in-memory MongoDB...`);
        try {
          await connectInMemory();
          return mongoose.connection;
        } catch (fallbackErr) {
          console.error('❌ [DB] In-memory MongoDB fallback also failed:', fallbackErr.message);
        }
      } else {
        console.error('❌ [DB] Fatal error connecting to database:', error.message);
      }
      connectPromise = null;
      throw error;
    }
  })();

  return connectPromise;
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
