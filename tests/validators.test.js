'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidUrl, normalizeUrl, isValidAlias } = require('../src/validators');

test('accepts http and https URLs', () => {
  assert.equal(isValidUrl('https://example.com'), true);
  assert.equal(isValidUrl('http://example.com/path?q=1'), true);
});

test('rejects non-http(s) schemes', () => {
  assert.equal(isValidUrl('javascript:alert(1)'), false);
  assert.equal(isValidUrl('ftp://example.com'), false);
  assert.equal(isValidUrl('file:///etc/passwd'), false);
});

test('rejects malformed input', () => {
  assert.equal(isValidUrl('not a url'), false);
  assert.equal(isValidUrl(''), false);
  assert.equal(isValidUrl(undefined), false);
  assert.equal(isValidUrl(null), false);
  assert.equal(isValidUrl(123), false);
});

test('rejects overly long URLs', () => {
  const longUrl = 'https://example.com/' + 'a'.repeat(3000);
  assert.equal(isValidUrl(longUrl), false);
});

test('normalizeUrl strips fragments', () => {
  assert.equal(normalizeUrl('https://example.com/page#section'), 'https://example.com/page');
});

test('normalizeUrl collapses bare-domain trailing slash', () => {
  assert.equal(normalizeUrl('https://example.com/'), normalizeUrl('https://example.com'));
});

test('normalizeUrl preserves path/query case (not lowercased)', () => {
  assert.equal(normalizeUrl('https://example.com/AbC?X=1'), 'https://example.com/AbC?X=1');
});

test('isValidAlias accepts reasonable aliases', () => {
  assert.equal(isValidAlias('my-link_1'), true);
  assert.equal(isValidAlias('abc'), true);
});

test('isValidAlias rejects too short, too long, and bad characters', () => {
  assert.equal(isValidAlias('ab'), false); // too short
  assert.equal(isValidAlias('a'.repeat(33)), false); // too long
  assert.equal(isValidAlias('has space'), false);
  assert.equal(isValidAlias('slash/es'), false);
});

test('isValidAlias rejects reserved words', () => {
  assert.equal(isValidAlias('api'), false);
  assert.equal(isValidAlias('health'), false);
  assert.equal(isValidAlias('shorten'), false);
});
