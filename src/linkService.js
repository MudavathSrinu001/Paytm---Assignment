'use strict';

const { encode } = require('./shortCode');
const { isValidUrl, normalizeUrl, isValidAlias } = require('./validators');

class ValidationError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ValidationError';
    this.status = status;
  }
}

/**
 * @param {import('./store').Store} store
 */
function createLinkService(store) {
  /**
   * Draw the next counter value and encode it. The counter is
   * persisted and only ever increments, so two calls never see the
   * same integer -- that's what makes auto-generated codes
   * collision-free by construction, not by luck.
   *
   * The while-loop below is a defensive belt-and-suspenders check:
   * it protects against the one edge case the counter alone doesn't
   * cover, a custom alias that happens to equal a code we haven't
   * generated yet (e.g. someone claims the alias "9" before the
   * counter gets there). Without it we'd silently overwrite their
   * link the day the counter caught up.
   */
  function generateUniqueCode() {
    let code;
    do {
      code = encode(store.nextId());
    } while (store.hasLink(code));
    return code;
  }

  function shorten({ url, customAlias }) {
    if (!isValidUrl(url)) {
      throw new ValidationError('url must be a valid http:// or https:// URL', 400);
    }
    const normalized = normalizeUrl(url);

    if (customAlias !== undefined && customAlias !== null) {
      if (!isValidAlias(customAlias)) {
        throw new ValidationError(
          'customAlias must be 3-32 characters (letters, digits, - or _) and not a reserved word',
          400
        );
      }
      if (store.hasLink(customAlias)) {
        throw new ValidationError('customAlias is already taken', 409);
      }
      const record = {
        longUrl: normalized,
        createdAt: new Date().toISOString(),
        clicks: 0,
        custom: true,
      };
      store.setLink(customAlias, record);
      return { code: customAlias, longUrl: normalized, created: true };
    }

    // No custom alias requested: treat re-shortening the same URL as
    // idempotent and hand back the existing code instead of minting a
    // new one. See the write-up for why -- short version: it keeps
    // the store from filling up with N identical rows for one link,
    // and callers get a stable code for a given URL. Anyone who
    // *wants* a second, distinct code for the same URL can always
    // supply a customAlias.
    const existingCode = store.getCodeForUrl(normalized);
    if (existingCode) {
      return { code: existingCode, longUrl: normalized, created: false };
    }

    const code = generateUniqueCode();
    const record = {
      longUrl: normalized,
      createdAt: new Date().toISOString(),
      clicks: 0,
      custom: false,
    };
    store.setLink(code, record);
    store.setCodeForUrl(normalized, code);
    return { code, longUrl: normalized, created: true };
  }

  function resolve(code) {
    const record = store.getLink(code);
    if (!record) return null;
    store.incrementClicks(code);
    return record;
  }

  function getStats(code) {
    return store.getLink(code);
  }

  return { shorten, resolve, getStats };
}

module.exports = { createLinkService, ValidationError };
