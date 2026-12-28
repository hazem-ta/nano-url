function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV === 'test') return;
    if (process.env.NODE_ENV === 'production' && (req.path === '/health' || req.path === '/api/health')) {
      return;
    }
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
}

function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Not allowed by CORS' });
  }
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400 && 'body' in err)) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier' });
  }

  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
}

module.exports = { requestLogger, notFoundHandler, errorHandler };
