const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { isDbConnected } = require('./config/db');
const { getEnv } = require('./config/env');
const { apiLimiter, authLimiter, redirectLimiter } = require('./middleware/rateLimiters');
const { requestLogger, notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth');
const urlRoutes = require('./routes/urls');
const analyticsRoutes = require('./routes/analytics');
const ShortUrl = require('./models/Url');
const ClickEvent = require('./models/ClickEvent');
const { extractClickMetadata } = require('./utils/analytics');

const SHORT_CODE_REGEX = /^[a-zA-Z0-9_-]{3,20}$/;
const IGNORED_ROOT_PATHS = new Set(['favicon.ico', 'robots.txt', 'sitemap.xml']);

function setNoCacheHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

function createApp(customConfig = {}) {
  const config = getEnv(customConfig);
  const app = express();

  app.set('jwtSecret', config.jwtSecret);
  app.set('shortBaseHost', config.shortBaseHost);

  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(helmet());

  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
  }));

  app.use(express.json({ limit: '16kb' }));
  app.use(express.urlencoded({ extended: true, limit: '16kb' }));
  app.use(requestLogger);

  // Health endpoints mounted before rate limiters so uptime probes never throttle API traffic
  const healthHandler = (req, res) => {
    const connected = isDbConnected();
    res.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
      database: connected ? 'connected' : 'disconnected',
      environment: config.nodeEnv
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.use('/api/', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);

  app.use('/api/auth', authRoutes);
  app.use('/api/urls', urlRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.head('/:shortCode', redirectLimiter, async (req, res) => {
    const { shortCode } = req.params;

    if (!shortCode || IGNORED_ROOT_PATHS.has(shortCode.toLowerCase())) {
      return res.status(404).end();
    }

    if (!SHORT_CODE_REGEX.test(shortCode)) {
      return res.status(400).end();
    }

    try {
      const url = await ShortUrl.findOne({ shortCode }).select('originalUrl').lean();
      if (!url) {
        return res.status(404).end();
      }
      setNoCacheHeaders(res);
      res.setHeader('Location', url.originalUrl);
      return res.status(302).end();
    } catch (err) {
      console.error('HEAD redirect error:', err);
      return res.status(500).end();
    }
  });

  app.get('/:shortCode', redirectLimiter, async (req, res) => {
    const { shortCode } = req.params;

    if (!shortCode || IGNORED_ROOT_PATHS.has(shortCode.toLowerCase())) {
      return res.status(404).json({ error: 'Not found' });
    }

    if (!SHORT_CODE_REGEX.test(shortCode)) {
      return res.status(400).json({ error: 'Invalid short code' });
    }

    try {
      const metadata = extractClickMetadata(req, config.jwtSecret || 'nano-url', {
        trustGeoHeaders: config.trustGeoHeaders
      });

      // Avoid inflating click metrics with link-preview bots and crawlers
      if (metadata.device === 'bot') {
        const url = await ShortUrl.findOne({ shortCode }).select('originalUrl').lean();
        if (!url) {
          return res.status(404).json({ error: 'URL not found' });
        }
        setNoCacheHeaders(res);
        return res.redirect(url.originalUrl);
      }

      const url = await ShortUrl.findOneAndUpdate(
        { shortCode },
        {
          $inc: { clicks: 1 },
          $set: { lastClickedAt: metadata.timestamp }
        },
        { new: false }
      );

      if (!url) {
        return res.status(404).json({ error: 'URL not found' });
      }

      ClickEvent.create({
        url: url._id,
        user: url.user,
        ...metadata
      }).catch((err) => {
        console.error('ClickEvent recording error:', err);
      });

      setNoCacheHeaders(res);
      res.redirect(url.originalUrl);
    } catch (err) {
      console.error('Redirect error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
