
// Loads and validates ALL environment variables in one place.
// Every other file imports config from here — never reads process.env directly.

require('dotenv').config();

const required = (key) => {
  const val = process.env[key];
  if (!val) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return val;
};

const optional = (key, fallback = null) => process.env[key] || fallback;

const config = {
  //  Runtime 
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  isDev: (process.env.NODE_ENV || 'development') === 'development',

  port: parseInt(process.env.PORT || '5000', 10),
  apiPrefix: process.env.API_PREFIX || '/api/v1',

  // Self-URL for internal API calls (tool registry, webhooks from self)
  apiSelfBase: process.env.API_SELF_BASE || null,

  //  Database 
  db: {
    uri: required('MONGODB_URI'),
  },

  //  Redis 
  redis: {
    url: optional('REDIS_URL', 'redis://127.0.0.1:6379'),
  },

  //  JWT 
  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'),
    refreshSecret: required('JWT_REFRESH_SECRET'),
    accessExpiresIn: optional('JWT_ACCESS_EXPIRES_IN', '15m'),
    refreshExpiresIn: optional('JWT_REFRESH_EXPIRES_IN', '7d'),
  },

  //  Cookies 
  cookieSecret: optional('COOKIE_SECRET', 'cookie-secret-change-me'),

  //  CORS 
  cors: {
    origin: optional('CLIENT_ORIGIN', 'http://localhost:5173'),
  },

  //  Rate limiting 
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
  },

  //  Email 
  email: {
    provider: optional('EMAIL_PROVIDER', 'stream'),        // stream | smtp | sendgrid
    from: optional('EMAIL_FROM', 'HospitalOS <no-reply@hospitalos.local>'),
    smtpHost: optional('SMTP_HOST'),
    smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: optional('SMTP_USER'),
    smtpPass: optional('SMTP_PASS'),
    sendgridKey: optional('SENDGRID_API_KEY'),
  },

  //  SMS 
  sms: {
    provider: optional('SMS_PROVIDER', 'stream'),          // stream | twilio
    twilioAccountSid: optional('TWILIO_ACCOUNT_SID'),
    twilioAuthToken: optional('TWILIO_AUTH_TOKEN'),
    twilioFrom: optional('TWILIO_FROM'),
  },

  //  Object storage 
  storage: {
    provider: optional('STORAGE_PROVIDER', 'local'),       // local | minio | s3
    localDir: optional('LOCAL_STORAGE_DIR', './uploads'),
    s3Endpoint: optional('S3_ENDPOINT'),
    s3Region: optional('S3_REGION', 'us-east-1'),
    s3AccessKey: optional('S3_ACCESS_KEY'),
    s3SecretKey: optional('S3_SECRET_KEY'),
    s3Bucket: optional('S3_BUCKET', 'hospitalos-docs'),
    s3ForcePathStyle: (process.env.S3_FORCE_PATH_STYLE || 'true') === 'true',
    signedUrlTtlSeconds: parseInt(process.env.S3_SIGNED_URL_TTL_SECONDS || '900', 10),
  },

  //  Encryption (PHI) 
  phi: {
    encryptionKey: optional('PHI_ENCRYPTION_KEY'),         // 64-char hex = 32 bytes
  },

  //  Razorpay 
  razorpay: {
    keyId: optional('RAZORPAY_KEY_ID'),
    keySecret: optional('RAZORPAY_KEY_SECRET'),
    webhookSecret: optional('RAZORPAY_WEBHOOK_SECRET'),
  },

  //  ABDM 
  abdm: {
    enabled: process.env.ABDM_ENABLED === 'true',
    env: optional('ABDM_ENV', 'sandbox'),
    baseUrl: optional('ABDM_BASE_URL', 'https://sandbox.abdm.gov.in/api'),
    clientId: optional('ABDM_CLIENT_ID'),
    clientSecret: optional('ABDM_CLIENT_SECRET'),
    hipId: optional('ABDM_HIP_ID'),
    hiuId: optional('ABDM_HIU_ID'),
  },

  //  PACS (imaging) 
  pacs: {
    baseUrl: optional('PACS_BASE_URL'),
    username: optional('PACS_USERNAME'),
    password: optional('PACS_PASSWORD'),
  },

  //  AI services 
  ai: {
    serviceUrl: optional('AI_SERVICE_URL', 'http://127.0.0.1:8000'),
    internalServiceToken: optional('INTERNAL_SERVICE_TOKEN'),
  },

  //  LLM providers 
  llm: {
    defaultProvider: optional('LLM_DEFAULT_PROVIDER', 'none'),  // none | gemini | openai | ollama
    geminiApiKey: optional('GEMINI_API_KEY'),
    openaiApiKey: optional('OPENAI_API_KEY'),
    ollamaBaseUrl: optional('OLLAMA_BASE_URL', 'http://127.0.0.1:11434'),
  },

  //  Logging 
  logging: {
    level: optional('LOG_LEVEL', process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  },

  //  Monitoring 
  sentry: {
    dsn: optional('SENTRY_DSN'),
  },

  //  MFA 
  mfa: {
    issuer: optional('MFA_ISSUER', 'HospitalOS'),
  },

  //  Lockout 
  lockout: {
    threshold: parseInt(process.env.LOCKOUT_THRESHOLD || '5', 10),
    minutes: parseInt(process.env.LOCKOUT_MINUTES || '15', 10),
  },

  //  Backups 
  backup: {
    dir: optional('BACKUP_DIR', '/backups/hospitalos'),
    keepDays: parseInt(process.env.KEEP_DAYS || '14', 10),
  },
};

module.exports = config;