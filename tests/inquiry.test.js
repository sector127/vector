import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/inquiry.js';

function createRes() {
  const res = {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
  };
  return res;
}

function createReq(overrides = {}) {
  return {
    method: 'POST',
    headers: {
      host: 'vectorhub.ge',
      origin: 'https://vectorhub.ge',
      'x-real-ip': '203.0.113.1',
      ...overrides.headers,
    },
    body: {
      name: 'Giorgi Beridze',
      company: 'Studio Test',
      phone: '+995 555 602360',
      email: 'giorgi@example.com',
      notes: '3D brass letters',
      ...overrides.body,
    },
    ...(overrides.method ? { method: overrides.method } : {}),
  };
}

describe('POST /api/inquiry', () => {
  const originalFetch = globalThis.fetch;
  const originalToken = process.env.TELEGRAM_BOT_TOKEN;
  const originalChat = process.env.TELEGRAM_CHAT_ID;
  let ipCounter = 10;

  const nextIp = () => `198.51.100.${++ipCounter}`;

  beforeEach(() => {
    process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token';
    process.env.TELEGRAM_CHAT_ID = '123456789';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = originalToken;
    if (originalChat === undefined) delete process.env.TELEGRAM_CHAT_ID;
    else process.env.TELEGRAM_CHAT_ID = originalChat;
  });

  it('rejects non-POST methods with 405', async () => {
    const res = createRes();
    await handler(createReq({ method: 'GET' }), res);
    assert.equal(res.statusCode, 405);
  });

  it('rejects requests from a different origin with 403', async () => {
    const res = createRes();
    await handler(createReq({ headers: { origin: 'https://evil.example' } }), res);
    assert.equal(res.statusCode, 403);
    assert.equal(res.payload.error, 'forbidden_origin');
  });

  it('silently swallows honeypot submissions without calling Telegram', async () => {
    let called = false;
    globalThis.fetch = async () => { called = true; throw new Error('should not be called'); };
    const res = createRes();
    await handler(createReq({ body: { website: 'https://spam.bot' } }), res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.success, true);
    assert.equal(called, false);
  });

  it('rejects missing required contact fields with 400', async () => {
    const res = createRes();
    await handler(createReq({ body: { name: 'Test', phone: '', email: '' } }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.error, 'invalid');
  });

  it('returns 503 when Telegram credentials are not configured', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    const res = createRes();
    await handler(createReq({ headers: { 'x-real-ip': nextIp() } }), res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.payload.error, 'not_configured');
  });

  it('rejects disallowed attachment extensions with 400', async () => {
    const res = createRes();
    await handler(createReq({
      headers: { 'x-real-ip': nextIp() },
      body: {
        fileName: 'malware.exe',
        fileData: 'data:application/octet-stream;base64,AAAA',
      },
    }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.error, 'invalid_file_type');
  });

  it('omits WhatsApp inline button for malformed phone inputs like "+"', async () => {
    let sentBody = null;
    globalThis.fetch = async (_url, opts) => {
      sentBody = JSON.parse(opts.body);
      return { json: async () => ({ ok: true, result: { message_id: 42 } }) };
    };

    const res = createRes();
    await handler(createReq({
      headers: { 'x-real-ip': nextIp() },
      body: { phone: '++', email: 'client@example.com' },
    }), res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.success, true);
    assert.equal(sentBody.reply_markup, undefined);
  });

  it('keeps Telegram message under 4096 chars and preserves valid HTML for huge notes', async () => {
    let sentBody = null;
    globalThis.fetch = async (_url, opts) => {
      sentBody = JSON.parse(opts.body);
      return { json: async () => ({ ok: true, result: { message_id: 99 } }) };
    };

    const res = createRes();
    await handler(createReq({
      headers: { 'x-real-ip': nextIp() },
      body: { notes: 'A & B <test> '.repeat(500) },
    }), res);

    assert.equal(res.statusCode, 200);
    assert.ok(sentBody.text.length <= 4096, `Expected <= 4096 chars, got ${sentBody.text.length}`);
    assert.ok(sentBody.text.includes('</pre>'), 'Closing </pre> tag must remain intact');
    assert.ok(sentBody.reply_markup?.inline_keyboard?.[0]?.[0]?.url.startsWith('https://wa.me/995555602360'));
  });
});
