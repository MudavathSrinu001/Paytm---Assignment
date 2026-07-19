'use strict';

const path = require('path');
const { Store } = require('./store');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'links.json');
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

const store = new Store(DATA_FILE);
const server = createApp(store, { baseUrl: BASE_URL });

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`url-shortener listening on ${BASE_URL} (data file: ${DATA_FILE})`);
});

module.exports = { server };
