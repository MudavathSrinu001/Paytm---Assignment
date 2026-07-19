'use strict';

const fs = require('fs');
const path = require('path');

/**
 * A tiny, dependency-free persistence layer backed by a single JSON
 * file on disk. It's not what you'd run at scale (see README /
 * write-up for what a production datastore would look like -- e.g.
 * Postgres for the mapping table plus Redis for a hot-code cache),
 * but it gives us real persistence across restarts with zero setup,
 * which is the right trade-off for a scoped take-home.
 *
 * Kept behind a small interface (getLink/setLink/hasLink/...) so the
 * rest of the app doesn't know or care that it's a JSON file --
 * swapping this for a real DB later means writing a new class with
 * the same methods.
 */
class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = { links: {}, urlIndex: {}, counter: 0 };
    this._load();
  }

  _load() {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      this.data = {
        links: parsed.links || {},
        urlIndex: parsed.urlIndex || {},
        counter: parsed.counter || 0,
      };
    } catch {
      // Corrupt or empty file: start fresh rather than crash the server.
      this.data = { links: {}, urlIndex: {}, counter: 0 };
    }
  }

  _persist() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    // Write to a temp file then rename, so a crash mid-write can't
    // leave behind a half-written, unparseable JSON file.
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  /** Hand out the next value in a monotonically increasing sequence. */
  nextId() {
    this.data.counter += 1;
    this._persist();
    return this.data.counter;
  }

  hasLink(code) {
    return Object.prototype.hasOwnProperty.call(this.data.links, code);
  }

  getLink(code) {
    return this.data.links[code] || null;
  }

  setLink(code, record) {
    this.data.links[code] = record;
    this._persist();
  }

  getCodeForUrl(normalizedUrl) {
    return this.data.urlIndex[normalizedUrl] || null;
  }

  setCodeForUrl(normalizedUrl, code) {
    this.data.urlIndex[normalizedUrl] = code;
    this._persist();
  }

  incrementClicks(code) {
    if (this.data.links[code]) {
      this.data.links[code].clicks += 1;
      this._persist();
    }
  }
}

module.exports = { Store };
