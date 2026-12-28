const mongoose = require('mongoose');

let nanoidGeneratorPromise;
const getNanoid = () => {
  if (!nanoidGeneratorPromise) {
    nanoidGeneratorPromise = import('nanoid').then(({ customAlphabet }) =>
      customAlphabet('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6)
    );
  }
  return nanoidGeneratorPromise;
};

const urlSchema = new mongoose.Schema(
  {
    originalUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048
    },
    shortCode: {
      type: String,
      unique: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    clicks: {
      type: Number,
      default: 0
    },
    lastClickedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

urlSchema.index({ user: 1, createdAt: -1 });
urlSchema.index({ user: 1, clicks: -1 });
urlSchema.index({ user: 1, originalUrl: 1 }, { unique: true });

urlSchema.pre('save', async function () {
  if (!this.shortCode) {
    const nanoid = await getNanoid();
    this.shortCode = nanoid();
  }
});

module.exports = mongoose.model('ShortUrl', urlSchema);
