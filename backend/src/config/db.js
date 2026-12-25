const mongoose = require('mongoose');
const config = require('./env');

async function connectDB() {
    try {
        mongoose.set('strictQuery', true);

        const conn = await mongoose.connect(config.db.uri, {
            autoIndex: !config.isProd,
        });

        console.log(`[DB] MongoDB connected`);

        mongoose.connection.on('error', (err) => {
            console.error('[DB] MongoDB runtime error:', err.message);
        });

        mongoose.connection.on('disconnected', () => {
            console.warn('[DB] MongoDB disconnected');
        });

        return conn;
    } catch (err) {
        console.error('[DB] MongoDB connection failed:', err.message);
        if (process.env.NODE_ENV === 'test') throw err;
        process.exit(1);
    }
}

async function disconnectDB() {
    await mongoose.connection.close();
    console.log('[DB] MongoDB connection closed');
}

module.exports = { connectDB, disconnectDB };