const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  const token = req.header('x-auth-token');

  if (!token) {
    return res.status(401).json({ error: 'No token, authorization denied' });
  }

  try {
    const secret = req.app.get('jwtSecret') || process.env.JWT_SECRET;
    const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
    const user = await User.findById(decoded.userId).select('_id username email createdAt');

    if (!user) {
      return res.status(401).json({ error: 'Token is not valid' });
    }

    req.user = user.id;
    req.currentUser = user;
    next();
  } catch {
    res.status(401).json({ error: 'Token is not valid' });
  }
};

module.exports = auth;
