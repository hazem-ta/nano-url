require('dotenv').config();

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3002',
  'http://127.0.0.1:3002'
];

function parseOrigins(raw, isProd) {
  const envOrigins = (raw || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const devOrigins = isProd ? [] : DEFAULT_DEV_ORIGINS;
  return [...new Set([...envOrigins, ...devOrigins])];
}

function parseHostFromUrl(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).host.toLowerCase();
  } catch {
    return '';
  }
}

function getEnv(overrides = {}) {
  const nodeEnv = overrides.nodeEnv || process.env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';
  const trustProxy = overrides.trustProxy ?? (isProd || process.env.TRUST_PROXY === 'true');
  const shortBaseUrl = overrides.shortBaseUrl ?? (process.env.SHORT_BASE_URL || '');

  return {
    nodeEnv,
    isProd,
    port: Number(overrides.port ?? process.env.PORT) || 5000,
    mongoUri: overrides.mongoUri ?? (process.env.MONGO_URI || 'mongodb://localhost:27017/nano-url'),
    hasExplicitMongoUri: Boolean(overrides.mongoUri ?? process.env.MONGO_URI),
    jwtSecret: overrides.jwtSecret ?? process.env.JWT_SECRET,
    trustProxy,
    trustGeoHeaders: overrides.trustGeoHeaders ?? (isProd || process.env.TRUST_PROXY === 'true'),
    shortBaseUrl,
    shortBaseHost: overrides.shortBaseHost ?? parseHostFromUrl(shortBaseUrl),
    allowedOrigins: overrides.allowedOrigins ?? parseOrigins(process.env.CLIENT_URL, isProd)
  };
}

function validateEnv() {
  const env = getEnv();

  if (!env.jwtSecret) {
    console.error('JWT_SECRET is required');
    process.exit(1);
  }

  if (env.isProd && !env.hasExplicitMongoUri) {
    console.error('MONGO_URI is required in production');
    process.exit(1);
  }

  if (env.isProd && env.jwtSecret.length < 32) {
    console.warn('Warning: JWT_SECRET is shorter than 32 characters. Use a stronger secret in production.');
  }

  if (env.isProd && env.allowedOrigins.length === 0) {
    console.warn('Warning: CLIENT_URL is not set in production. Browser cross-origin requests will be blocked by CORS.');
  }

  return env;
}

module.exports = { getEnv, validateEnv, parseOrigins, parseHostFromUrl };
