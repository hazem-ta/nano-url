const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
const DUMMY_PASSWORD_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

const emailNormalizeOptions = {
  gmail_remove_dots: false,
  gmail_remove_subaddress: false
};

const signToken = (req, userId) => {
  const secret = req.app.get('jwtSecret') || process.env.JWT_SECRET;
  return jwt.sign({ userId }, secret, { algorithm: 'HS256', expiresIn: '7d' });
};

router.post('/register',
  [
    body('username').trim().isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters')
      .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username can only contain letters, numbers, and underscores'),
    body('email').trim().isEmail().normalizeEmail(emailNormalizeOptions).withMessage('Invalid email address'),
    body('password').isLength({ min: 6, max: 72 }).withMessage('Password must be 6-72 characters')
  ],
  validate,
  async (req, res) => {
    const { username, email, password } = req.body;

    try {
      let user = await User.findOne({ email });
      if (user) {
        return res.status(400).json({ error: 'User already exists' });
      }

      user = await User.findOne({ username: username.toLowerCase() });
      if (user) {
        return res.status(400).json({ error: 'Username already taken' });
      }

      user = new User({ username: username.toLowerCase(), email, password });
      await user.save();

      const token = signToken(req, user.id);

      res.status(201).json({ token, user: { id: user.id, username: user.username, email: user.email } });
    } catch (err) {
      if (err.code === 11000) {
        const message = err.keyPattern?.email ? 'User already exists' : 'Username already taken';
        return res.status(409).json({ error: message });
      }
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.post('/login',
  [
    body('email').trim().isEmail().normalizeEmail(emailNormalizeOptions).withMessage('Invalid email address'),
    body('password').notEmpty().withMessage('Password is required')
  ],
  validate,
  async (req, res) => {
    const { email, password } = req.body;

    try {
      const user = await User.findOne({ email }).select('+password');
      if (!user) {
        await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
        return res.status(400).json({ error: 'Invalid credentials' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(400).json({ error: 'Invalid credentials' });
      }

      const token = signToken(req, user.id);

      res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.get('/me', auth, (req, res) => {
  if (!req.currentUser) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json(req.currentUser);
});

module.exports = router;
