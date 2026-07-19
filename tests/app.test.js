'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { Store } = require('../src/store');
const { createApp } = require('../src/app');

async function startServer() {
  const file = path.join(os.tmpdir(), `url-shortener-app-test-${crypto.randomUUID()}.json`);
  const store = new Store(file);
  const server = createApp(store, { baseUrl: 'http://localhost:0' });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  return {
    base,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('POST /shorten then GET /:code round-trips to a 301 redirect', async () => {
  const { base, close } = await startServer();
  try {
    const shortenRes = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/hello' }),
    });
    assert.equal(shortenRes.status, 201);
    const { code } = await shortenRes.json();
    assert.ok(code);

    const redirectRes = await fetch(`${base}/${code}`, { redirect: 'manual' });
    assert.equal(redirectRes.status, 301);
    assert.equal(redirectRes.headers.get('location'), 'https://example.com/hello');
  } finally {
    await close();
  }
});

test('GET /:code for an unknown code returns 404', async () => {
  const { base, close } = await startServer();
  try {
    const res = await fetch(`${base}/does-not-exist`, { redirect: 'manual' });
    assert.equal(res.status, 404);
  } finally {
    await close();
  }
});

test('POST /shorten rejects an invalid URL with 400', async () => {
  const { base, close } = await startServer();
  try {
    const res = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'not-a-url' }),
    });
    assert.equal(res.status, 400);
  } finally {
    await close();
  }
});

test('POST /shorten with a custom alias uses that alias, and rejects a repeat', async () => {
  const { base, close } = await startServer();
  try {
    const first = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/a', customAlias: 'my-code' }),
    });
    assert.equal(first.status, 201);
    const body = await first.json();
    assert.equal(body.code, 'my-code');

    const second = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/b', customAlias: 'my-code' }),
    });
    assert.equal(second.status, 409);
  } finally {
    await close();
  }
});

test('POST /shorten twice with the same URL returns 200 + the same code the second time', async () => {
  const { base, close } = await startServer();
  try {
    const first = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/dup' }),
    });
    const firstBody = await first.json();
    assert.equal(first.status, 201);

    const second = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/dup' }),
    });
    const secondBody = await second.json();
    assert.equal(second.status, 200);
    assert.equal(secondBody.code, firstBody.code);
  } finally {
    await close();
  }
});

test('GET /api/stats/:code reports click counts', async () => {
  const { base, close } = await startServer();
  try {
    const shortenRes = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/stats-me' }),
    });
    const { code } = await shortenRes.json();

    await fetch(`${base}/${code}`, { redirect: 'manual' });
    await fetch(`${base}/${code}`, { redirect: 'manual' });

    const statsRes = await fetch(`${base}/api/stats/${code}`);
    const stats = await statsRes.json();
    assert.equal(stats.clicks, 2);
    assert.equal(stats.longUrl, 'https://example.com/stats-me');
  } finally {
    await close();
  }
});

test('malformed JSON body returns 400, not a crash', async () => {
  const { base, close } = await startServer();
  try {
    const res = await fetch(`${base}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not valid json',
    });
    assert.equal(res.status, 400);
  } finally {
    await close();
  }
});

test('GET /health reports ok', async () => {
  const { base, close } = await startServer();
  try {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
  } finally {
    await close();
  }
});
