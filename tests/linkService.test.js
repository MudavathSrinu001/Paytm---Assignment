'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const { Store } = require('../src/store');
const { createLinkService, ValidationError } = require('../src/linkService');

function freshService() {
  const file = path.join(os.tmpdir(), `url-shortener-test-${crypto.randomUUID()}.json`);
  const store = new Store(file);
  const service = createLinkService(store);
  return { service, store, file };
}

test('shorten() creates a code for a valid URL', () => {
  const { service } = freshService();
  const result = service.shorten({ url: 'https://example.com/page' });
  assert.ok(result.code.length > 0);
  assert.equal(result.longUrl, 'https://example.com/page');
  assert.equal(result.created, true);
});

test('shorten() rejects an invalid URL', () => {
  const { service } = freshService();
  assert.throws(
    () => service.shorten({ url: 'not-a-url' }),
    (err) => err instanceof ValidationError && err.status === 400
  );
});

test('shorten() called twice with the same URL returns the same code (idempotent)', () => {
  const { service } = freshService();
  const first = service.shorten({ url: 'https://example.com/dup' });
  const second = service.shorten({ url: 'https://example.com/dup' });
  assert.equal(first.code, second.code);
  assert.equal(second.created, false);
});

test('shorten() with a customAlias creates that exact code', () => {
  const { service } = freshService();
  const result = service.shorten({ url: 'https://example.com/x', customAlias: 'my-alias' });
  assert.equal(result.code, 'my-alias');
});

test('shorten() rejects a customAlias that is already taken', () => {
  const { service } = freshService();
  service.shorten({ url: 'https://example.com/a', customAlias: 'taken' });
  assert.throws(
    () => service.shorten({ url: 'https://example.com/b', customAlias: 'taken' }),
    (err) => err instanceof ValidationError && err.status === 409
  );
});

test('shorten() rejects a malformed customAlias', () => {
  const { service } = freshService();
  assert.throws(
    () => service.shorten({ url: 'https://example.com/a', customAlias: 'no spaces allowed' }),
    (err) => err instanceof ValidationError && err.status === 400
  );
});

test('a customAlias can coexist with an auto-generated code for the same URL', () => {
  const { service } = freshService();
  const auto = service.shorten({ url: 'https://example.com/shared' });
  const custom = service.shorten({ url: 'https://example.com/shared', customAlias: 'shared-link' });
  assert.notEqual(auto.code, custom.code);
});

test('resolve() returns the stored record for a known code and increments clicks', () => {
  const { service } = freshService();
  const { code } = service.shorten({ url: 'https://example.com/z' });
  const first = service.resolve(code);
  const second = service.resolve(code);
  assert.equal(first.longUrl, 'https://example.com/z');
  assert.equal(second.clicks, 2);
});

test('resolve() returns null for an unknown code', () => {
  const { service } = freshService();
  assert.equal(service.resolve('does-not-exist'), null);
});

test('data survives across Store instances pointed at the same file (persistence)', () => {
  const { service, file } = freshService();
  const { code } = service.shorten({ url: 'https://example.com/persisted' });

  const reloadedStore = new Store(file);
  const reloadedService = createLinkService(reloadedStore);
  const record = reloadedService.resolve(code);

  assert.ok(record);
  assert.equal(record.longUrl, 'https://example.com/persisted');

  fs.unlinkSync(file);
});
