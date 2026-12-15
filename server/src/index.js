const express = require('express');
const createApp = require('./app');
const { connectDB } = require('./config/db');
const { seedDatabaseIfEmpty } = require('./seeds/seed');

let initPromise = null;

const ensureInitialized = async () => {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await seedDatabaseIfEmpty();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
};

const app = express();

// Ensure MongoDB connection and initial seed before serving API requests
app.use(async (req, res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'Database connection unavailable',
      error: error.message,
    });
  }
});

app.use(createApp());

module.exports = app;
