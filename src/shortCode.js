'use strict';

// Base62 alphabet: digits, lowercase, uppercase. URL-safe, no padding needed.
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BASE = ALPHABET.length;

/**
 * Encode a non-negative integer as a base62 string.
 * This is a pure, deterministic, bijective mapping: every distinct
 * integer produces a distinct string, and vice versa. That's the
 * whole collision story for auto-generated codes -- see store.js's
 * counter, which hands out a fresh integer per call.
 */
function encode(num) {
  if (!Number.isInteger(num) || num < 0) {
    throw new RangeError('encode() expects a non-negative integer');
  }
  if (num === 0) return ALPHABET[0];
  let out = '';
  while (num > 0) {
    out = ALPHABET[num % BASE] + out;
    num = Math.floor(num / BASE);
  }
  return out;
}

module.exports = { encode, ALPHABET, BASE };
