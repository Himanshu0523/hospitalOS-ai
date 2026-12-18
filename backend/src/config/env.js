// src/config/env.js
require('dotenv').config();

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

module.exports = {
    env,
    isProd,
    port: Number(process.env.PORT) || 5000,
    apiPrefix: process.env.API_PREFIX || '/api/v1',

    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hospitalos',
    redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',

    cors: {
        origin: process.env.CORS_ORIGIN
            ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
            : ['http://localhost:5173', 'http://localhost:3000'],
    },

    cookieSecret: process.env.COOKIE_SECRET || 'dev-cookie-secret-change-in-production',

    jwt: {
        accessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-in-production',
        refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production',
        accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },

    phiEncryptionKey: process.env.PHI_ENCRYPTION_KEY || '',

    storage: {
        provider: process.env.STORAGE_PROVIDER || 'local',
        localDir: process.env.STORAGE_LOCAL_DIR || './storage',
    },

    aiService: {
        url: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
        internalToken: process.env.INTERNAL_SERVICE_TOKEN || '',
    },

    llm: {
        provider: process.env.LLM_PROVIDER || 'stub',
        geminiApiKey: process.env.GEMINI_API_KEY || '',
        geminiBaseUrl: process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta',
        openaiApiKey: process.env.OPENAI_API_KEY || '',
        openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
        ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
    },
};