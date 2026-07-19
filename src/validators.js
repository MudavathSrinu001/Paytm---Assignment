'use strict';

const MAX_URL_LENGTH = 2048; // matches common browser/proxy limits
const ALIAS_RE = /^[A-Za-z0-9_-]{3,32}$/;
const RESERVED_ALIASES = new Set(['api', 'health', 'shorten', 'favicon.ico']);

/**
 * A URL is "valid" here if it parses and points somewhere a browser
 * would actually follow a redirect to. We deliberately restrict to
 * http/https -- accepting things like javascript: or file: would turn
 * this endpoint into an open redirect / XSS vector.
 */
function isValidUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  if (rawUrl.length === 0 || rawUrl.length > MAX_URL_LENGTH) return false;

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) return false;
  if (!parsed.hostname) return false;
  return true;
}

/**
 * Normalize a URL so that trivially-equivalent inputs
 * (http://x.com vs http://x.com/, with vs without a #fragment)
 * are treated as the same destination for duplicate detection.
 * We do NOT lowercase the path/query -- those can be case sensitive
 * on the target server, only the scheme/host are safely normalized
 * (the URL class already lowercases those for us).
 */
function normalizeUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  parsed.hash = '';
  let normalized = parsed.toString();
  if (parsed.pathname === '/' && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

function isValidAlias(alias) {
  return (
    typeof alias === 'string' &&
    ALIAS_RE.test(alias) &&
    !RESERVED_ALIASES.has(alias.toLowerCase())
  );
}

module.exports = {
  isValidUrl,
  normalizeUrl,
  isValidAlias,
  MAX_URL_LENGTH,
  ALIAS_RE,
  RESERVED_ALIASES,
};
