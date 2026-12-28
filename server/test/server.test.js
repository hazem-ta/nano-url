const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { body } = require('express-validator');

const User = require('../models/User');
const Url = require('../models/Url');
const ClickEvent = require('../models/ClickEvent');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const { errorHandler } = require('../middleware/errorHandler');
const { isValidUrl, normalizeUrl, escapeRegex } = require('../utils/urlValidation');
const {
  parseUserAgent,
  parseReferrer,
  extractCountry,
  hashVisitor,
  extractClickMetadata,
  parseRangeDays,
  buildDateBuckets,
  formatBreakdown,
  mergeTimeseries
} = require('../utils/analytics');
const { createApp } = require('../app');

describe('User schema', () => {
  it('excludes password by default with select: false', () => {
    assert.equal(User.schema.path('password').options.select, false);
  });

  it('configures username and email with unique and trim without redundant index: true', () => {
    for (const field of ['username', 'email']) {
      const schemaPath = User.schema.path(field);
      assert.equal(schemaPath.options.unique, true);
      assert.equal(schemaPath.options.trim, true);
      assert.equal(schemaPath.options.index, undefined);
    }
  });

  it('enables timestamps and compares hashed passwords', async () => {
    assert.equal(User.schema.options.timestamps, true);
    const plain = 'CorrectHorseBatteryStaple1!';
    const hashed = await bcrypt.hash(plain, 10);
    const user = new User({ username: 'alice', email: 'alice@example.com', password: hashed });

    assert.equal(await user.comparePassword(plain), true);
    assert.equal(await user.comparePassword('wrong-password'), false);
  });
});

describe('Url schema', () => {
  it('requires user, caps originalUrl at 2048, and includes lastClickedAt', () => {
    assert.equal(Url.schema.path('user').isRequired, true);
    assert.equal(Url.schema.path('originalUrl').options.maxlength, 2048);
    assert.equal(Url.schema.path('shortCode').options.unique, true);
    assert.ok(Url.schema.path('lastClickedAt'));
  });

  it('defines compound indexes for sorting, top links, and deduplication', () => {
    const indexes = Url.schema.indexes();

    assert.ok(indexes.find(([f]) => f.user === 1 && f.createdAt === -1));
    assert.ok(indexes.find(([f]) => f.user === 1 && f.clicks === -1));
    const uniqueUrl = indexes.find(([f]) => f.user === 1 && f.originalUrl === 1);
    assert.ok(uniqueUrl);
    assert.equal(uniqueUrl[1]?.unique, true);
  });

  it('fails synchronous validation on missing user or oversized URL', () => {
    const missingUser = new Url({ originalUrl: 'https://example.com' });
    assert.ok(missingUser.validateSync()?.errors?.user);

    const tooLong = new Url({
      originalUrl: 'https://example.com/' + 'a'.repeat(2050),
      user: new mongoose.Types.ObjectId()
    });
    assert.ok(tooLong.validateSync()?.errors?.originalUrl);
  });
});

describe('ClickEvent schema', () => {
  it('requires url, user, and visitorHash and disables __v', () => {
    assert.equal(ClickEvent.schema.path('url').isRequired, true);
    assert.equal(ClickEvent.schema.path('user').isRequired, true);
    assert.equal(ClickEvent.schema.path('visitorHash').isRequired, true);
    assert.equal(ClickEvent.schema.options.versionKey, false);
  });

  it('defines user/timestamp, url/timestamp, and 180-day TTL indexes', () => {
    const indexes = ClickEvent.schema.indexes();
    assert.ok(indexes.find(([f]) => f.user === 1 && f.timestamp === -1));
    assert.ok(indexes.find(([f]) => f.url === 1 && f.timestamp === -1));

    const ttlIndex = indexes.find(([f, opts]) => f.timestamp === 1 && typeof opts?.expireAfterSeconds === 'number');
    assert.ok(ttlIndex);
    assert.equal(ttlIndex[1].expireAfterSeconds, 180 * 24 * 60 * 60);
  });
});

describe('urlValidation utils', () => {
  it('accepts valid public http/https URLs', () => {
    assert.equal(isValidUrl('https://example.com'), true);
    assert.equal(isValidUrl('http://example.com/path?x=1'), true);
    assert.equal(isValidUrl('https://github.com/hazem-ta/nano-url'), true);
  });

  it('rejects invalid schemes, credentials, and private/loopback/metadata hosts', () => {
    assert.equal(isValidUrl('javascript:alert(1)'), false);
    assert.equal(isValidUrl('ftp://example.com'), false);
    assert.equal(isValidUrl('not-a-url'), false);
    assert.equal(isValidUrl('https://user:pass@example.com'), false);
    assert.equal(isValidUrl('http://localhost:5000/abc'), false);
    assert.equal(isValidUrl('http://127.0.0.1/abc'), false);
    assert.equal(isValidUrl('http://0.0.0.0/abc'), false);
    assert.equal(isValidUrl('http://10.0.0.1/internal'), false);
    assert.equal(isValidUrl('http://192.168.1.1/admin'), false);
    assert.equal(isValidUrl('http://172.16.0.5/internal'), false);
    assert.equal(isValidUrl('http://169.254.169.254/latest/meta-data/'), false);
    assert.equal(isValidUrl('http://[::1]/abc'), false);
  });

  it('blocks self-redirect loops against single or multiple disallowed hosts', () => {
    assert.equal(isValidUrl('https://Example.COM/abc', 'example.com'), false);
    assert.equal(isValidUrl('https://go.example.com/abc', ['api.example.com', 'GO.example.com']), false);
    assert.equal(isValidUrl('https://other.example.com/abc', ['api.example.com', 'go.example.com']), true);
  });

  it('normalizes URL casing consistently for deduplication', () => {
    assert.equal(normalizeUrl('HTTPS://Example.COM'), 'https://example.com/');
    assert.equal(normalizeUrl('https://example.com/'), 'https://example.com/');
    assert.equal(normalizeUrl('https://EXAMPLE.com/Path?A=1'), 'https://example.com/Path?A=1');
  });

  it('escapes regex metacharacters safely', () => {
    assert.equal(escapeRegex('a.b+c?d[e](f)'), 'a\\.b\\+c\\?d\\[e\\]\\(f\\)');
  });
});

describe('analytics utils', () => {
  it('parses user agents across device, browser, and OS', () => {
    assert.deepEqual(
      parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'),
      { device: 'desktop', browser: 'Chrome', os: 'Windows' }
    );
    assert.deepEqual(
      parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'),
      { device: 'mobile', browser: 'Safari', os: 'iOS' }
    );
    assert.deepEqual(
      parseUserAgent('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Firefox/118.0'),
      { device: 'tablet', browser: 'Firefox', os: 'iOS' }
    );
    assert.deepEqual(
      parseUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'),
      { device: 'bot', browser: 'Other', os: 'Other' }
    );
    assert.deepEqual(parseUserAgent(''), { device: 'unknown', browser: 'Other', os: 'Other' });
  });

  it('normalizes referrer headers and detects Direct traffic', () => {
    assert.equal(parseReferrer(''), 'Direct');
    assert.equal(parseReferrer('not a url'), 'Direct');
    assert.equal(parseReferrer('https://www.GitHub.com/hazem-ta/nano-url'), 'github.com');
    assert.equal(parseReferrer('http://x.com/home'), 'x.com');
  });

  it('extracts valid country codes from proxy headers', () => {
    assert.equal(extractCountry({ 'cf-ipcountry': 'eg' }), 'EG');
    assert.equal(extractCountry({ 'x-vercel-ip-country': 'US' }), 'US');
    assert.equal(extractCountry({ 'cf-ipcountry': 'XX' }), 'Unknown');
    assert.equal(extractCountry({}), 'Unknown');
  });

  it('ignores spoofed x-forwarded-for and respects trustGeoHeaders', () => {
    const reqA = {
      ip: '203.0.113.10',
      headers: {
        'user-agent': 'Mozilla/5.0 Chrome/120.0.0.0',
        'x-forwarded-for': '1.1.1.1',
        'x-country-code': 'US'
      }
    };
    const reqB = {
      ip: '203.0.113.10',
      headers: {
        'user-agent': 'Mozilla/5.0 Chrome/120.0.0.0',
        'x-forwarded-for': '8.8.8.8',
        'x-country-code': 'US'
      }
    };

    const metaA = extractClickMetadata(reqA, 'secret-123', { trustGeoHeaders: false });
    const metaB = extractClickMetadata(reqB, 'secret-123', { trustGeoHeaders: false });
    const metaTrusted = extractClickMetadata(reqA, 'secret-123', { trustGeoHeaders: true });

    assert.equal(metaA.visitorHash, metaB.visitorHash);
    assert.equal(metaA.country, 'Unknown');
    assert.equal(metaTrusted.country, 'US');
  });

  it('hashes visitors deterministically without leaking IP', () => {
    const h1 = hashVisitor({ ip: '1.2.3.4', userAgent: 'UA', dateStr: '2026-12-28', secret: 's1' });
    const h2 = hashVisitor({ ip: '1.2.3.4', userAgent: 'UA', dateStr: '2026-12-28', secret: 's1' });
    const h3 = hashVisitor({ ip: '1.2.3.4', userAgent: 'UA', dateStr: '2026-12-29', secret: 's1' });

    assert.equal(h1.length, 24);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.ok(!h1.includes('1.2.3.4'));
  });

  it('parses ranges, generates continuous UTC buckets, and formats breakdowns', () => {
    assert.equal(parseRangeDays('7d'), 7);
    assert.equal(parseRangeDays('30d'), 30);
    assert.equal(parseRangeDays('90d'), 90);
    assert.equal(parseRangeDays('1y'), null);

    const now = new Date('2026-12-28T12:00:00Z');
    const buckets = buildDateBuckets(3, now);
    assert.deepEqual(buckets, ['2026-12-26', '2026-12-27', '2026-12-28']);

    const merged = mergeTimeseries(buckets, [{ _id: '2026-12-27', clicks: 5, uniqueVisitors: 3 }]);
    assert.deepEqual(merged, [
      { date: '2026-12-26', clicks: 0, uniqueVisitors: 0 },
      { date: '2026-12-27', clicks: 5, uniqueVisitors: 3 },
      { date: '2026-12-28', clicks: 0, uniqueVisitors: 0 }
    ]);

    const breakdown = formatBreakdown([{ _id: 'github.com', count: 3 }, { _id: 'Direct', count: 1 }], 4);
    assert.deepEqual(breakdown, [
      { name: 'github.com', count: 3, percentage: 75 },
      { name: 'Direct', count: 1, percentage: 25 }
    ]);
  });
});

describe('middlewares', () => {
  const createMockRes = () => ({
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  });

  it('validate passes valid requests and rejects invalid ones with 400', async () => {
    const okReq = { body: { name: 'nano' } };
    const okRes = createMockRes();
    let passed = false;
    await body('name').notEmpty().run(okReq);
    validate(okReq, okRes, () => { passed = true; });
    assert.equal(passed, true);

    const badReq = { body: { name: '' } };
    const badRes = createMockRes();
    let badPassed = false;
    await body('name').notEmpty().withMessage('Name is required').run(badReq);
    validate(badReq, badRes, () => { badPassed = true; });
    assert.equal(badPassed, false);
    assert.equal(badRes.statusCode, 400);
    assert.equal(badRes.body.errors[0].msg, 'Name is required');
  });

  it('auth rejects tokens signed with non-HS256 algorithms or wrong secret', async () => {
    const res = createMockRes();
    const badToken = jwt.sign({ userId: '507f1f77bcf86cd799439011' }, 'wrong-secret', { algorithm: 'HS512' });
    const req = {
      header: () => badToken,
      app: { get: (key) => (key === 'jwtSecret' ? 'app-specific-secret' : undefined) }
    };
    let nextCalled = false;
    await auth(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });

  it('errorHandler maps CORS and malformed JSON errors accurately', () => {
    const corsRes = createMockRes();
    errorHandler(new Error('Not allowed by CORS'), {}, corsRes, () => {});
    assert.equal(corsRes.statusCode, 403);

    const jsonErr = new SyntaxError('Unexpected token');
    jsonErr.status = 400;
    jsonErr.body = '{bad';
    const jsonRes = createMockRes();
    errorHandler(jsonErr, {}, jsonRes, () => {});
    assert.equal(jsonRes.statusCode, 400);
    assert.equal(jsonRes.body.error, 'Invalid JSON payload');
  });
});

describe('HTTP app integration (no DB required)', () => {
  let server;
  let baseUrl;
  const customSecret = 'custom-app-secret-key-at-least-32-chars';

  before(async () => {
    process.env.NODE_ENV = 'test';
    const app = createApp({
      nodeEnv: 'test',
      jwtSecret: customSecret,
      allowedOrigins: ['https://allowed.example.com']
    });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('returns 503 degraded on /health and /api/health without consuming API rate limit', async () => {
    for (const path of ['/health', '/api/health']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 503);
      assert.equal(res.headers.get('ratelimit-limit'), null);
      const data = await res.json();
      assert.equal(data.status, 'degraded');
      assert.equal(data.database, 'disconnected');
      assert.ok(typeof data.uptime === 'number');
    }
  });

  it('returns 404 for favicon.ico and robots.txt on GET and HEAD without hitting DB', async () => {
    assert.equal((await fetch(`${baseUrl}/favicon.ico`)).status, 404);
    assert.equal((await fetch(`${baseUrl}/robots.txt`)).status, 404);
    assert.equal((await fetch(`${baseUrl}/favicon.ico`, { method: 'HEAD' })).status, 404);
    assert.equal((await fetch(`${baseUrl}/a!`, { method: 'HEAD' })).status, 400);
  });

  it('returns 401 for protected URL and analytics endpoints without JWT', async () => {
    assert.equal((await fetch(`${baseUrl}/api/urls`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/analytics/overview`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/urls/507f1f77bcf86cd799439011/analytics`)).status, 401);
  });

  it('blocks disallowed CORS origins with 403', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.equal(res.status, 403);
  });

  it('returns 404 for unknown API routes', async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(res.status, 404);
    const data = await res.json();
    assert.equal(data.error, 'Route not found');
  });
});
