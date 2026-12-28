const crypto = require('node:crypto');

const RANGE_MAP = {
  '7d': 7,
  '30d': 30,
  '90d': 90
};

function parseUserAgent(ua = '') {
  const value = String(ua || '');
  if (!value.trim()) {
    return { device: 'unknown', browser: 'Other', os: 'Other' };
  }

  let device = 'desktop';
  if (/(bot|crawl|spider|slurp|mediapartners|bingpreview|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|whatsapp|curl|wget|python-requests|go-http-client|headless)/i.test(value)) {
    device = 'bot';
  } else if (/(ipad|tablet|playbook|silk)|(android(?!.*mobi))/i.test(value)) {
    device = 'tablet';
  } else if (/(mobi|iphone|ipod|blackberry|iemobile|opera mini|windows phone)/i.test(value)) {
    device = 'mobile';
  }

  let browser = 'Other';
  if (/Edg\//i.test(value) || /EdgA\//i.test(value) || /EdgiOS\//i.test(value)) {
    browser = 'Edge';
  } else if (/OPR\//i.test(value) || /Opera/i.test(value)) {
    browser = 'Opera';
  } else if (/Chrome\//i.test(value) || /CriOS\//i.test(value)) {
    browser = 'Chrome';
  } else if (/Firefox\//i.test(value) || /FxiOS\//i.test(value)) {
    browser = 'Firefox';
  } else if (/Safari\//i.test(value) && !/Chrome\//i.test(value) && !/Chromium\//i.test(value)) {
    browser = 'Safari';
  }

  let os = 'Other';
  if (/(iphone|ipad|ipod|cpu os|iphone os)/i.test(value)) {
    os = 'iOS';
  } else if (/android/i.test(value)) {
    os = 'Android';
  } else if (/windows/i.test(value)) {
    os = 'Windows';
  } else if (/(macintosh|mac os x)/i.test(value)) {
    os = 'macOS';
  } else if (/linux/i.test(value)) {
    os = 'Linux';
  }

  return { device, browser, os };
}

function parseReferrer(refererHeader = '') {
  const raw = String(refererHeader || '').trim();
  if (!raw) return 'Direct';

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Direct';
    }
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return hostname || 'Direct';
  } catch {
    return 'Direct';
  }
}

function extractCountry(headers = {}) {
  const candidates = [
    headers['cf-ipcountry'],
    headers['x-vercel-ip-country'],
    headers['x-country-code'],
    headers['cloudfront-viewer-country']
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const code = String(candidate).trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1') {
      return code;
    }
  }

  return 'Unknown';
}

function hashVisitor({ ip = '', userAgent = '', dateStr = '', secret = 'nano-url' }) {
  const day = dateStr || new Date().toISOString().slice(0, 10);
  const input = `${ip}|${userAgent}|${day}|${secret}`;
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 24);
}

function extractClickMetadata(req, secret, options = {}) {
  const headers = req.headers || {};
  const userAgent = headers['user-agent'] || '';
  const { device, browser, os } = parseUserAgent(userAgent);
  const referrer = parseReferrer(headers.referer || headers.referrer || '');
  const trustGeoHeaders = options.trustGeoHeaders !== false;
  const country = trustGeoHeaders ? extractCountry(headers) : 'Unknown';
  const ip = req.ip || req.socket?.remoteAddress || '';
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);

  return {
    timestamp: now,
    visitorHash: hashVisitor({ ip, userAgent, dateStr, secret }),
    device,
    browser,
    os,
    referrer,
    country
  };
}

function parseRangeDays(range = '30d') {
  if (typeof range !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(RANGE_MAP, range) ? RANGE_MAP[range] : null;
}

function getRangeStartDate(days, now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start;
}

function buildDateBuckets(days, now = new Date()) {
  const buckets = [];
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - i);
    buckets.push(d.toISOString().slice(0, 10));
  }

  return buckets;
}

function formatBreakdown(rows = [], total = 0) {
  const safeTotal = Number(total) || 0;
  return rows.map((row) => {
    const count = Number(row.count) || 0;
    const percentage = safeTotal > 0 ? Math.round((count / safeTotal) * 1000) / 10 : 0;
    return {
      name: row._id || 'Unknown',
      count,
      percentage
    };
  });
}

function mergeTimeseries(buckets, rows = []) {
  const map = new Map();
  for (const row of rows) {
    map.set(row._id, {
      clicks: Number(row.clicks) || 0,
      uniqueVisitors: Number(row.uniqueVisitors) || 0
    });
  }

  return buckets.map((date) => {
    const entry = map.get(date);
    return {
      date,
      clicks: entry ? entry.clicks : 0,
      uniqueVisitors: entry ? entry.uniqueVisitors : 0
    };
  });
}

module.exports = {
  parseUserAgent,
  parseReferrer,
  extractCountry,
  hashVisitor,
  extractClickMetadata,
  parseRangeDays,
  getRangeStartDate,
  buildDateBuckets,
  formatBreakdown,
  mergeTimeseries
};
