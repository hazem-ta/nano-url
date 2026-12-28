const express = require('express');
const { query } = require('express-validator');
const mongoose = require('mongoose');
const ShortUrl = require('../models/Url');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { parseRangeDays, getRangeStartDate } = require('../utils/analytics');
const { aggregateClickAnalytics } = require('../services/analyticsService');

const router = express.Router();

router.get('/overview',
  auth,
  [
    query('range').optional().isIn(['7d', '30d', '90d']).withMessage('Range must be 7d, 30d, or 90d')
  ],
  validate,
  async (req, res) => {
    try {
      const range = req.query.range || '30d';
      const days = parseRangeDays(range) || 30;
      const startDate = getRangeStartDate(days);
      const userObjectId = new mongoose.Types.ObjectId(req.user);

      const [urlSummaryAgg, topLinks, analytics] = await Promise.all([
        ShortUrl.aggregate([
          { $match: { user: userObjectId } },
          {
            $group: {
              _id: null,
              totalLinks: { $sum: 1 },
              totalClicks: { $sum: '$clicks' },
              activeLinks: {
                $sum: { $cond: [{ $gt: ['$clicks', 0] }, 1, 0] }
              }
            }
          }
        ]),
        ShortUrl.find({ user: req.user })
          .sort({ clicks: -1, createdAt: -1 })
          .limit(5)
          .lean(),
        aggregateClickAnalytics(
          {
            user: userObjectId,
            timestamp: { $gte: startDate }
          },
          days
        )
      ]);

      const urlStats = urlSummaryAgg[0] || { totalLinks: 0, totalClicks: 0, activeLinks: 0 };

      res.json({
        range,
        summary: {
          totalLinks: urlStats.totalLinks,
          activeLinks: urlStats.activeLinks,
          totalClicks: urlStats.totalClicks,
          periodClicks: analytics.periodClicks,
          uniqueVisitors: analytics.uniqueVisitors
        },
        clicksOverTime: analytics.clicksOverTime,
        devices: analytics.devices,
        browsers: analytics.browsers,
        os: analytics.os,
        referrers: analytics.referrers,
        countries: analytics.countries,
        topLinks
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
