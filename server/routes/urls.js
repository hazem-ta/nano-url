const express = require('express');
const { body, query } = require('express-validator');
const mongoose = require('mongoose');
const ShortUrl = require('../models/Url');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
const MAX_RETRIES = 5;

const isValidUrl = (url, disallowedHost = '') => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    if (disallowedHost && parsed.host.toLowerCase() === disallowedHost.toLowerCase()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

router.isValidUrl = isValidUrl;

router.post('/',
  auth,
  [
    body('originalUrl')
      .trim()
      .notEmpty().withMessage('URL is required')
      .isLength({ max: 2048 }).withMessage('URL must be at most 2048 characters')
      .custom((value, { req }) => {
        if (!isValidUrl(value, req.get('host'))) {
          throw new Error('Invalid URL or redirect loop');
        }
        return true;
      })
  ],
  validate,
  async (req, res) => {
    const { originalUrl } = req.body;

    try {
      const existing = await ShortUrl.findOne({ originalUrl, user: req.user });
      if (existing) {
        return res.json(existing);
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
                return res.json(found);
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
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  validate,
  async (req, res) => {
    try {
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 10;
      const skip = (page - 1) * limit;

      const urls = await ShortUrl.find({ user: req.user })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      const total = await ShortUrl.countDocuments({ user: req.user });

      res.json({
        urls,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
          totalUrls: total
        }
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

    await url.deleteOne();
    res.json({ message: 'URL deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
