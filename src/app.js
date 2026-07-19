'use strict';

const http = require('http');
const { createLinkService, ValidationError } = require('./linkService');

const MAX_BODY_BYTES = 1e6; // 1MB, generous for a JSON body of one URL

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new ValidationError('request body too large', 413));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new ValidationError('request body must be valid JSON', 400));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

/**
 * @param {import('./store').Store} store
 * @param {{ baseUrl?: string }} [options]
 */
function createApp(store, { baseUrl = '' } = {}) {
  const { shorten, resolve, getStats } = createLinkService(store);

  return http.createServer(async (req, res) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url, 'http://localhost');
    } catch {
      return sendJson(res, 400, { error: 'invalid request path' });
    }
    const pathname = parsedUrl.pathname;

    try {
      if (req.method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, { status: 'ok' });
      }

      if (req.method === 'POST' && pathname === '/shorten') {
        const body = await readJsonBody(req);
        const result = shorten({ url: body.url, customAlias: body.customAlias });
        return sendJson(res, result.created ? 201 : 200, {
          code: result.code,
          shortUrl: baseUrl ? `${baseUrl}/${result.code}` : `/${result.code}`,
          longUrl: result.longUrl,
        });
      }

      if (req.method === 'GET' && pathname.startsWith('/api/stats/')) {
        const code = decodeURIComponent(pathname.slice('/api/stats/'.length));
        const record = getStats(code);
        if (!record) return sendJson(res, 404, { error: 'unknown code' });
        return sendJson(res, 200, {
          code,
          longUrl: record.longUrl,
          createdAt: record.createdAt,
          clicks: record.clicks,
        });
      }

      // Anything else that looks like GET /<code> (single path segment,
      // no nested slashes) is a redirect lookup.
      if (req.method === 'GET' && pathname.length > 1 && !pathname.slice(1).includes('/')) {
        const code = decodeURIComponent(pathname.slice(1));
        const record = resolve(code);
        if (!record) return sendJson(res, 404, { error: 'unknown code' });
        res.writeHead(301, { Location: record.longUrl });
        return res.end();
      }

      return sendJson(res, 404, { error: 'not found' });
    } catch (err) {
      if (err instanceof ValidationError) {
        return sendJson(res, err.status, { error: err.message });
      }
      // eslint-disable-next-line no-console
      console.error(err);
      return sendJson(res, 500, { error: 'internal server error' });
    }
  });
}

module.exports = { createApp };
