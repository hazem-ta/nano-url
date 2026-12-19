const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { body } = require('express-validator');

const User = require('../models/User');
const Url = require('../models/Url');
const validate = require('../middleware/validate');
const urlsRouter = require('../routes/urls');

describe('User schema', () => {
  it('excludes password by default with select: false', () => {
    const passwordPath = User.schema.path('password');
    assert.equal(passwordPath.options.select, false);
  });

  it('configures username and email with unique and trim without redundant index: true', () => {
    for (const field of ['username', 'email']) {
      const schemaPath = User.schema.path(field);
      assert.equal(schemaPath.options.unique, true);
      assert.equal(schemaPath.options.trim, true);
      assert.notEqual(schemaPath.options.index, true);
      assert.equal(schemaPath.options.index, undefined);
    }
  });

  it('enables timestamps', () => {
    assert.equal(User.schema.options.timestamps, true);
  });

  it('compares bcrypt-hashed passwords accurately via comparePassword', async () => {
    const plainPassword = 'CorrectHorseBatteryStaple1!';
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const user = new User({
      username: 'alice',
      email: 'alice@example.com',
      password: hashedPassword
    });

    assert.equal(await user.comparePassword(plainPassword), true);
    assert.equal(await user.comparePassword('wrong-password'), false);
  });
});

describe('Url schema', () => {
  it('requires user path', () => {
    const userPath = Url.schema.path('user');
    assert.equal(userPath.isRequired, true);
  });

  it('sets originalUrl maxlength to 2048', () => {
    const originalUrlPath = Url.schema.path('originalUrl');
    assert.equal(originalUrlPath.options.maxlength, 2048);
  });

  it('configures shortCode with unique: true and without redundant index: true', () => {
    const shortCodePath = Url.schema.path('shortCode');
    assert.equal(shortCodePath.options.unique, true);
    assert.notEqual(shortCodePath.options.index, true);
    assert.equal(shortCodePath.options.index, undefined);
  });

  it('defines compound indexes for user/createdAt and unique user/originalUrl', () => {
    const indexes = Url.schema.indexes();

    const userCreatedAtIndex = indexes.find(
      ([fields]) => fields.user === 1 && fields.createdAt === -1
    );
    assert.ok(userCreatedAtIndex, 'Expected compound index { user: 1, createdAt: -1 }');

    const userOriginalUrlIndex = indexes.find(
      ([fields]) => fields.user === 1 && fields.originalUrl === 1
    );
    assert.ok(userOriginalUrlIndex, 'Expected compound index { user: 1, originalUrl: 1 }');
    assert.equal(userOriginalUrlIndex[1]?.unique, true);
  });

  it('fails synchronous validation when user is missing', () => {
    const doc = new Url({ originalUrl: 'https://example.com' });
    const err = doc.validateSync();
    assert.ok(err);
    assert.ok(err.errors.user);
  });

  it('fails synchronous validation when originalUrl exceeds 2048 characters', () => {
    const doc = new Url({
      originalUrl: 'https://example.com/' + 'a'.repeat(2050),
      user: new mongoose.Types.ObjectId()
    });
    const err = doc.validateSync();
    assert.ok(err);
    assert.ok(err.errors.originalUrl);
  });
});

describe('validate middleware', () => {
  const createMockRes = () => {
    const res = {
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
    };
    return res;
  };

  it('calls next() when validation passes', async () => {
    const req = { body: { name: 'nano' } };
    const res = createMockRes();
    let nextCalled = false;

    await body('name').notEmpty().run(req);
    validate(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(res.statusCode, null);
    assert.equal(res.body, null);
  });

  it('returns 400 with errors array and does not call next() when validation fails', async () => {
    const req = { body: { name: '' } };
    const res = createMockRes();
    let nextCalled = false;

    await body('name').notEmpty().withMessage('Name is required').run(req);
    validate(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 400);
    assert.ok(Array.isArray(res.body?.errors));
    assert.equal(res.body.errors.length, 1);
    assert.equal(res.body.errors[0].msg, 'Name is required');
  });
});

describe('urlsRouter.isValidUrl', () => {
  it('accepts valid http and https URLs', () => {
    assert.equal(urlsRouter.isValidUrl('https://example.com'), true);
    assert.equal(urlsRouter.isValidUrl('http://example.com/path?x=1'), true);
  });

  it('rejects non-http(s) schemes and malformed strings', () => {
    assert.equal(urlsRouter.isValidUrl('javascript:alert(1)'), false);
    assert.equal(urlsRouter.isValidUrl('ftp://example.com'), false);
    assert.equal(urlsRouter.isValidUrl('not-a-url'), false);
    assert.equal(urlsRouter.isValidUrl(''), false);
  });

  it('rejects self-redirect URLs matching disallowedHost case-insensitively including port', () => {
    assert.equal(urlsRouter.isValidUrl('https://Example.COM/abc', 'example.com'), false);
    assert.equal(urlsRouter.isValidUrl('http://LOCALHOST:5000/abc', 'localhost:5000'), false);
    assert.equal(urlsRouter.isValidUrl('http://localhost:5000/abc', 'localhost:3000'), true);
    assert.equal(urlsRouter.isValidUrl('https://other.example.com/abc', 'example.com'), true);
  });
});
