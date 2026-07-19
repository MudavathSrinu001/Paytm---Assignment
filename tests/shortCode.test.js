'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { encode } = require('../src/shortCode');

test('encode(0) returns the first alphabet character', () => {
  assert.equal(encode(0), '0');
});

test('encode is deterministic', () => {
  assert.equal(encode(12345), encode(12345));
});

test('encode never repeats for the first 100k integers (no collisions)', () => {
  const seen = new Set();
  for (let i = 0; i < 100000; i++) {
    const code = encode(i);
    assert.ok(!seen.has(code), `duplicate code produced for i=${i}: ${code}`);
    seen.add(code);
  }
  assert.equal(seen.size, 100000);
});

test('encode output is URL-safe (alphanumeric only)', () => {
  for (const i of [0, 1, 61, 62, 63, 999999]) {
    assert.match(encode(i), /^[0-9a-zA-Z]+$/);
  }
});

test('encode rejects negative numbers and non-integers', () => {
  assert.throws(() => encode(-1));
  assert.throws(() => encode(1.5));
  assert.throws(() => encode(NaN));
});
