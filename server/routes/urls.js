const express = require('express');
const { body, query } = require('express-validator');
const mongoose = require('mongoose');
const ShortUrl = require('../models/Url');
const ClickEvent = require('../models/ClickEvent');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createUrlLimiter } = require('../middleware/rateLimiters');
const { isValidUrl, normalizeUrl, escapeRegex } = require('../utils/urlValidation');
const { parseRangeDays, getRangeStartDate } = require('../utils/analytics');
const { aggregateClickAnalytics } = require('../services/analyticsService');

const router = express.Router();
const MAX_RETRIES = 5;

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  most_clicks: { clicks: -1, createdAt: -1 },
  least_clicks: { clicks: 1, createdAt: -1 }
};

router.isValidUrl = isValidUrl;

router.post('/',
  auth,
  createUrlLimiter,
  [
    body('originalUrl')
      .trim()
      .notEmpty().withMessage('URL is required')
      .isLength({ max: 2048 }).withMessage('URL must be at most 2048 characters')
      .custom((value, { req }) => {
        const disallowed = [req.get('host'), req.app.get('shortBaseHost')].filter(Boolean);
        if (!isValidUrl(value, disallowed)) {
          throw new Error('Invalid URL, private address, or redirect loop');
        }
        return true;
      })
  ],
  validate,
  async (req, res) => {
    let originalUrl;
    try {
      originalUrl = normalizeUrl(req.body.originalUrl);
    } catch {
      return res.status(400).json({ error: 'Invalid URL' });
    }

    try {
      const existing = await ShortUrl.findOne({ originalUrl, user: req.user });
      if (existing) {
        return res.json({ ...existing.toObject(), alreadyExists: true });
      }

      for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
        try {
          const url = new ShortUrl({
            originalUrl,
            user: req.user
          });
          await url.save();
          return res.status(201).json(url);
        } catch (err) {
          if (err.code === 11000) {
            if (err.keyPattern?.shortCode) {
              continue;
            }
            if (err.keyPattern?.originalUrl || (err.keyPattern?.user && err.keyPattern?.originalUrl)) {
              const found = await ShortUrl.findOne({ originalUrl, user: req.user });
              if (found) {
                return res.json({ ...found.toObject(), alreadyExists: true });
              }
            }
          }
          throw err;
        }
      }

      return res.status(500).json({ error: 'Could not generate a unique short code' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.get('/',
  auth,
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('search').optional().trim().isLength({ max: 200 }).withMessage('Search must be at most 200 characters'),
    query('sort').optional().isIn(Object.keys(SORT_MAP)).withMessage('Invalid sort option')
  ],
  validate,
  async (req, res) => {
    try {
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 10;
      const skip = (page - 1) * limit;
      const search = (req.query.search || '').trim();
      const sortKey = req.query.sort || 'newest';
      const sort = SORT_MAP[sortKey] || SORT_MAP.newest;

      const filter = { user: req.user };
      if (search) {
        const pattern = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ originalUrl: pattern }, { shortCode: pattern }];
      }

      const userObjectId = new mongoose.Types.ObjectId(req.user);

      const [urls, total, summaryAgg] = await Promise.all([
        ShortUrl.find(filter).sort(sort).skip(skip).limit(limit).lean(),
        ShortUrl.countDocuments(filter),
        ShortUrl.aggregate([
          { $match: { user: userObjectId } },
          {
            $group: {
              _id: null,
              totalUrls: { $sum: 1 },
              totalClicks: { $sum: '$clicks' },
              activeLinks: {
                $sum: { $cond: [{ $gt: ['$clicks', 0] }, 1, 0] }
              }
            }
          }
        ])
      ]);

      const stats = summaryAgg[0] || { totalUrls: 0, totalClicks: 0, activeLinks: 0 };

      res.json({
        urls,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
          totalUrls: total
        },
        summary: {
          totalUrls: stats.totalUrls,
          totalClicks: stats.totalClicks,
          activeLinks: stats.activeLinks
        }
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.get('/:id/analytics',
  auth,
  [
    query('range').optional().isIn(['7d', '30d', '90d']).withMessage('Range must be 7d, 30d, or 90d')
  ],
  validate,
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ error: 'Invalid URL ID' });
      }

      const range = req.query.range || '30d';
      const days = parseRangeDays(range) || 30;
      const startDate = getRangeStartDate(days);

      const url = await ShortUrl.findOne({ _id: req.params.id, user: req.user }).lean();
      if (!url) {
        return res.status(404).json({ error: 'URL not found' });
      }

      const matchStage = {
        url: url._id,
        timestamp: { $gte: startDate }
      };

      const [analytics, recentClicks] = await Promise.all([
        aggregateClickAnalytics(matchStage, days),
        ClickEvent.find(matchStage)
          .sort({ timestamp: -1 })
          .limit(10)
          .select('-visitorHash -user')
          .lean()
      ]);

      res.json({
        url,
        range,
        ...analytics,
        recentClicks
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.delete('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid URL ID' });
    }

    const url = await ShortUrl.findOne({ _id: req.params.id, user: req.user });

    if (!url) {
      return res.status(404).json({ error: 'URL not found' });
    }

    await Promise.all([
      url.deleteOne(),
      ClickEvent.deleteMany({ url: url._id })
    ]);

    res.json({ message: 'URL deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
