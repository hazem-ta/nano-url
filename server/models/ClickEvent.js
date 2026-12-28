const mongoose = require('mongoose');

const CLICK_EVENT_TTL_SECONDS = 180 * 24 * 60 * 60; // 180 days

const clickEventSchema = new mongoose.Schema(
  {
    url: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ShortUrl',
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    visitorHash: {
      type: String,
      required: true
    },
    device: {
      type: String,
      enum: ['desktop', 'mobile', 'tablet', 'bot', 'unknown'],
      default: 'unknown'
    },
    browser: {
      type: String,
      default: 'Other'
    },
    os: {
      type: String,
      default: 'Other'
    },
    referrer: {
      type: String,
      default: 'Direct'
    },
    country: {
      type: String,
      default: 'Unknown'
    }
  },
  { versionKey: false }
);

clickEventSchema.index({ user: 1, timestamp: -1 });
clickEventSchema.index({ url: 1, timestamp: -1 });
clickEventSchema.index({ timestamp: 1 }, { expireAfterSeconds: CLICK_EVENT_TTL_SECONDS });

module.exports = mongoose.model('ClickEvent', clickEventSchema);
